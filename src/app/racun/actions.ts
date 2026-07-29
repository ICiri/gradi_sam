"use server";

import { cookies, headers } from "next/headers";
import { desc, eq } from "drizzle-orm";

import { db } from "@/db";
import {
  equipment,
  privacyRequests,
  providers,
  reservations,
  session as sessionTable,
  user as userTable,
  userConsents,
} from "@/db/schema";
import { APIError } from "better-auth/api";

import { auth } from "@/lib/auth";
import { changePasswordSchema } from "@/lib/auth-schemas";
import { requestContextFromHeaders, writeAuditLog } from "@/lib/audit";
import {
  buildConsentChangeRow,
  OPTIONAL_CONSENT_TYPES,
  type ConsentType,
} from "@/lib/consents";
import { FLASH_COOKIE_NAME, FLASH_MAX_AGE_SECONDS } from "@/lib/flash";
import {
  AUTH_ACTION_LIMITS,
  consumeRateLimit,
  rateLimitMessageHr,
} from "@/lib/rate-limit";
import { getCurrentUser } from "@/lib/session";

export type ConsentUpdateResult = { ok: boolean; message: string };

/**
 * Consent changes are appended, never updated. Withdrawal writes a row with
 * accepted false and withdrawnAt set to now.
 */
export async function updateConsentAction(input: {
  type: string;
  accepted: boolean;
}): Promise<ConsentUpdateResult> {
  const me = await getCurrentUser();
  if (!me) return { ok: false, message: "Prijavite se za promjenu privola." };

  if (!(OPTIONAL_CONSENT_TYPES as string[]).includes(input.type)) {
    return {
      ok: false,
      message:
        "Uvjete korištenja i Politiku privatnosti nije moguće povući dok je račun aktivan. Za brisanje podataka pošaljite zahtjev za brisanje računa.",
    };
  }
  const type = input.type as ConsentType;
  const accepted = input.accepted === true;
  const requestHeaders = await headers();
  const context = requestContextFromHeaders(requestHeaders);

  try {
    await db.insert(userConsents).values(
      buildConsentChangeRow(type, accepted, {
        userId: me.id,
        ipAddress: context.ipAddress,
      }),
    );
  } catch (error) {
    console.error("[racun] zapis privole nije uspio", error);
    return { ok: false, message: "Promjena nije zapisana, pokušajte ponovno." };
  }

  await writeAuditLog({
    actorUserId: me.id,
    eventType: "user.consent.updated",
    entityType: "user_consent",
    entityId: me.id,
    meta: { consentType: type, accepted },
    context,
  });

  return {
    ok: true,
    message: accepted ? "Privola je zabilježena." : "Privola je povučena.",
  };
}

export type ChangePasswordResult = { ok: boolean; message: string };

/**
 * Password change from the account page. Requires the current password, revokes
 * every other session and keeps this browser signed in with a fresh session
 * cookie (better-auth returns a new token and nextCookies forwards it).
 */
export async function changePasswordAction(
  input: unknown,
): Promise<ChangePasswordResult> {
  const me = await getCurrentUser();
  if (!me) return { ok: false, message: "Prijavite se za promjenu lozinke." };

  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Provjerite unesene lozinke.",
    };
  }

  const limit = consumeRateLimit(
    `password-change:${me.id}`,
    AUTH_ACTION_LIMITS.passwordChange,
  );
  if (!limit.allowed) {
    return { ok: false, message: rateLimitMessageHr(limit.retryAfterSeconds) };
  }

  const requestHeaders = await headers();

  try {
    await auth.api.changePassword({
      body: {
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
        revokeOtherSessions: true,
      },
      headers: requestHeaders,
    });
  } catch (error) {
    if (error instanceof APIError) {
      const code = (error.body as { code?: string } | undefined)?.code;
      if (code === "INVALID_PASSWORD") {
        return { ok: false, message: "Trenutna lozinka nije ispravna." };
      }
      if (code === "PASSWORD_TOO_SHORT") {
        return { ok: false, message: "Nova lozinka mora imati najmanje 8 znakova." };
      }
      if (code === "PASSWORD_TOO_LONG") {
        return { ok: false, message: "Nova lozinka može imati najviše 128 znakova." };
      }
      if (code === "CREDENTIAL_ACCOUNT_NOT_FOUND") {
        return {
          ok: false,
          message:
            "Za ovaj račun ne postoji lozinka. Postavite je preko stranice Zaboravljena lozinka.",
        };
      }
      if (error.status === "UNAUTHORIZED") {
        return { ok: false, message: "Sesija je istekla. Prijavite se ponovno." };
      }
    }
    console.error("[racun] promjena lozinke nije uspjela", error);
    return {
      ok: false,
      message: "Promjena lozinke trenutno nije moguća. Pokušajte ponovno kasnije.",
    };
  }

  await writeAuditLog({
    actorUserId: me.id,
    eventType: "user.password_changed",
    entityType: "user",
    entityId: me.id,
    meta: { revokedOtherSessions: true },
    context: requestContextFromHeaders(requestHeaders),
  });

  return {
    ok: true,
    message:
      "Lozinka je promijenjena. Odjavili smo sve druge uređaje, ovdje ostajete prijavljeni.",
  };
}

export type DataExportResult =
  | { ok: true; filename: string; json: string }
  | { ok: false; error: string };

/** GDPR article 15 and 20: everything we hold about the signed in user. */
export async function exportMyDataAction(): Promise<DataExportResult> {
  const me = await getCurrentUser();
  if (!me) return { ok: false, error: "Prijavite se za preuzimanje podataka." };

  const requestHeaders = await headers();
  const context = requestContextFromHeaders(requestHeaders);

  const limit = consumeRateLimit(`data-export:${me.id}`, AUTH_ACTION_LIMITS.dataExport);
  if (!limit.allowed) {
    return { ok: false, error: rateLimitMessageHr(limit.retryAfterSeconds) };
  }

  try {
    const [userRow] = await db
      .select({
        id: userTable.id,
        name: userTable.name,
        email: userTable.email,
        emailVerified: userTable.emailVerified,
        role: userTable.role,
        phone: userTable.phone,
        address: userTable.address,
        image: userTable.image,
        createdAt: userTable.createdAt,
        updatedAt: userTable.updatedAt,
        deletedAt: userTable.deletedAt,
        anonymizedAt: userTable.anonymizedAt,
      })
      .from(userTable)
      .where(eq(userTable.id, me.id))
      .limit(1);

    if (!userRow) return { ok: false, error: "Račun nije pronađen." };

    const consents = await db
      .select({
        consentType: userConsents.consentType,
        accepted: userConsents.accepted,
        textVersion: userConsents.textVersion,
        acceptedAt: userConsents.acceptedAt,
        withdrawnAt: userConsents.withdrawnAt,
        ipAddress: userConsents.ipAddress,
      })
      .from(userConsents)
      .where(eq(userConsents.userId, me.id))
      .orderBy(desc(userConsents.acceptedAt));

    const reservationRows = await db
      .select({
        id: reservations.id,
        equipmentId: reservations.equipmentId,
        equipmentName: equipment.name,
        startAt: reservations.startAt,
        endAt: reservations.endAt,
        status: reservations.status,
        quantity: reservations.quantity,
        pricingUnit: reservations.pricingUnitSnapshot,
        unitPriceCents: reservations.unitPriceCentsSnapshot,
        subtotalCents: reservations.subtotalCents,
        depositCents: reservations.depositCentsSnapshot,
        totalCents: reservations.totalCents,
        note: reservations.note,
        createdAt: reservations.createdAt,
        cancelledAt: reservations.cancelledAt,
      })
      .from(reservations)
      .leftJoin(equipment, eq(equipment.id, reservations.equipmentId))
      .where(eq(reservations.customerId, me.id))
      .orderBy(desc(reservations.createdAt));

    const providerRows = await db
      .select({
        id: providers.id,
        companyName: providers.companyName,
        oib: providers.oib,
        description: providers.description,
        pickupAddress: providers.pickupAddress,
        createdAt: providers.createdAt,
      })
      .from(providers)
      .where(eq(providers.userId, me.id))
      .limit(1);

    const payload = {
      napomena:
        "Izvoz osobnih podataka s RentBuild platforme. Lozinka nije uključena jer je čuvamo samo kao nepovratni hash.",
      izvezeno: new Date().toISOString(),
      korisnik: userRow,
      privole: consents,
      rezervacije: reservationRows,
      najmodavac: providerRows[0] ?? null,
    };

    await db.insert(privacyRequests).values({
      userId: me.id,
      requestType: "export",
      status: "completed",
      note: "Samostalno preuzimanje podataka sa stranice Moj račun.",
      resolvedAt: new Date(),
    });

    await writeAuditLog({
      actorUserId: me.id,
      eventType: "user.data_exported",
      entityType: "user",
      entityId: me.id,
      context,
    });

    const stamp = new Date().toISOString().slice(0, 10);
    return {
      ok: true,
      filename: `rentbuild-moji-podaci-${stamp}.json`,
      json: JSON.stringify(payload, null, 2),
    };
  } catch (error) {
    console.error("[racun] izvoz podataka nije uspio", error);
    return {
      ok: false,
      error: "Izvoz trenutno nije moguć. Pokušajte ponovno za nekoliko minuta.",
    };
  }
}

export type DeletionResult =
  | { ok: true; redirectTo: string }
  | { ok: false; error: string };

/**
 * Erasure request: marks the account deleted, kills every session and signs
 * the person out. The actual erasure or anonymisation is done by a human, the
 * row in privacy_requests stays pending until then.
 */
export async function requestAccountDeletionAction(input?: {
  reason?: string;
}): Promise<DeletionResult> {
  const me = await getCurrentUser();
  if (!me) return { ok: false, error: "Prijavite se za zahtjev za brisanje." };

  const requestHeaders = await headers();
  const context = requestContextFromHeaders(requestHeaders);
  const reason = typeof input?.reason === "string" ? input.reason.trim().slice(0, 500) : "";
  const now = new Date();

  try {
    await db.transaction(async (tx) => {
      await tx.insert(privacyRequests).values({
        userId: me.id,
        requestType: "erasure",
        status: "pending",
        note: reason.length > 0 ? reason : "Zahtjev poslan sa stranice Moj račun.",
      });
      await tx
        .update(userTable)
        .set({ deletedAt: now, updatedAt: now })
        .where(eq(userTable.id, me.id));
    });
  } catch (error) {
    console.error("[racun] zahtjev za brisanje nije zapisan", error);
    return {
      ok: false,
      error: "Zahtjev nije zapisan. Pokušajte ponovno ili nam pišite na privatnost@rentbuild.local.",
    };
  }

  await writeAuditLog({
    actorUserId: me.id,
    eventType: "user.erasure_requested",
    entityType: "user",
    entityId: me.id,
    meta: reason.length > 0 ? { reason } : null,
    context,
  });

  // Revoke every session of this user, then clear the cookie for this browser.
  try {
    await auth.api.revokeSessions({ headers: requestHeaders });
  } catch (error) {
    console.error("[racun] revokeSessions nije uspio", error);
  }
  try {
    await db.delete(sessionTable).where(eq(sessionTable.userId, me.id));
  } catch (error) {
    console.error("[racun] brisanje sesija nije uspjelo", error);
  }
  try {
    await auth.api.signOut({ headers: requestHeaders });
  } catch (error) {
    console.error("[racun] signOut nije uspio", error);
  }

  await setFlash(
    "Zahtjev za brisanje računa je zaprimljen. Odjavili smo vas, a potvrdu ćete dobiti e-poštom.",
  );

  return { ok: true, redirectTo: "/" };
}

export async function signOutAction(): Promise<{ ok: boolean; redirectTo: string }> {
  try {
    await auth.api.signOut({ headers: await headers() });
  } catch (error) {
    console.error("[racun] odjava nije uspjela", error);
  }
  return { ok: true, redirectTo: "/" };
}

async function setFlash(message: string): Promise<void> {
  const store = await cookies();
  store.set(FLASH_COOKIE_NAME, message, {
    path: "/",
    maxAge: FLASH_MAX_AGE_SECONDS,
    sameSite: "lax",
    httpOnly: false,
  });
}
