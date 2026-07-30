"use server";

import { revalidatePath } from "next/cache";

import { sendReservationDecision } from "@/lib/booking/notifications";

import { writeProviderAudit } from "./audit";
import { requireProviderForAction } from "./guard";
import { blockingReservationsPhrase } from "./plural";
import {
  categoryExists,
  countBlockingReservations,
  decideReservation,
  ensureUniqueSlug,
  findOwnedEquipment,
  findOwnedReservation,
  insertEquipment,
  setEquipmentActive,
  softDeleteEquipment,
  updateOwnedEquipment,
  upsertPrimaryImage,
  type EquipmentWriteInput,
} from "./mutations";
import {
  equipmentFormSchema,
  firstIssueMessage,
  parseCoordinate,
  parseMoneyToCents,
  resolveImageUrl,
} from "./schemas";
import type {
  ProviderActionResult,
  ProviderRedirectResult,
  ToggleActiveResult,
} from "./types";

/**
 * Server actions for the provider dashboard.
 *
 * Shape of every action: resolve the session and the providers row, re-validate
 * the payload with the same zod schema the form uses, then hand a verified
 * providerId to the mutation layer. Ids that arrive from the client are only
 * ever used inside a WHERE clause that also pins providerId, so they cannot
 * reach another provider's rows.
 */

const GENERIC_ERROR = "Radnja trenutno nije moguća. Pokušaj ponovno za nekoliko minuta.";
const NOT_FOUND_ERROR = "Stroj nije pronađen ili nije tvoj.";
const STALE_ERROR = "Zahtjev je u međuvremenu promijenjen, osvježi stranicu.";

function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

type ParsedForm = {
  write: EquipmentWriteInput;
  imageUrl: string;
};

/** Turns validated strings into the column types. */
function toWriteInput(values: {
  name: string;
  description: string;
  categoryId: string;
  pricingUnit: "hour" | "day";
  priceEur: string;
  depositEur: string;
  locationName: string;
  address: string;
  latitude: string;
  longitude: string;
  imageSource: "preset" | "url";
  imagePreset: string;
  imageUrl: string;
}): ParsedForm | null {
  const priceCents = parseMoneyToCents(values.priceEur);
  if (priceCents === null || priceCents <= 0) return null;

  const depositCents =
    values.depositEur.trim() === "" ? 0 : parseMoneyToCents(values.depositEur);
  if (depositCents === null || depositCents < 0) return null;

  const imageUrl = resolveImageUrl(values);
  if (imageUrl === "") return null;

  return {
    write: {
      name: values.name.trim(),
      description: emptyToNull(values.description),
      categoryId: values.categoryId,
      pricingUnit: values.pricingUnit,
      priceCents,
      depositCents,
      locationName: emptyToNull(values.locationName),
      address: emptyToNull(values.address),
      latitude: parseCoordinate(values.latitude),
      longitude: parseCoordinate(values.longitude),
    },
    imageUrl,
  };
}

function revalidateCatalog(slug?: string): void {
  revalidatePath("/moja-oprema");
  revalidatePath("/oprema");
  revalidatePath("/");
  if (slug) revalidatePath(`/oprema/${slug}`);
}

export async function createEquipmentAction(
  input: unknown,
): Promise<ProviderRedirectResult> {
  const access = await requireProviderForAction();
  if (!access.ok) return { ok: false, error: access.error };

  const parsed = equipmentFormSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssueMessage(parsed.error) };

  const values = toWriteInput(parsed.data);
  if (!values) return { ok: false, error: "Provjeri cijenu, polog i odabir slike." };

  if (!(await categoryExists(values.write.categoryId))) {
    return { ok: false, error: "Odabrana kategorija ne postoji." };
  }

  try {
    const slug = await ensureUniqueSlug(values.write.name);
    const created = await insertEquipment(access.provider.id, slug, values.write);
    await upsertPrimaryImage(created.id, values.imageUrl, values.write.name);

    await writeProviderAudit({
      actorUserId: access.user.id,
      eventType: "equipment.created",
      entityType: "equipment",
      entityId: created.id,
      meta: {
        slug: created.slug,
        priceCents: values.write.priceCents,
        pricingUnit: values.write.pricingUnit,
      },
    });

    revalidateCatalog(created.slug);
    return { ok: true, redirectTo: "/moja-oprema?uspjeh=stvoreno" };
  } catch (error) {
    console.error("[moja-oprema] stvaranje stroja nije uspjelo", error);
    return { ok: false, error: GENERIC_ERROR };
  }
}

export async function updateEquipmentAction(
  equipmentId: string,
  input: unknown,
): Promise<ProviderRedirectResult> {
  const access = await requireProviderForAction();
  if (!access.ok) return { ok: false, error: access.error };

  if (typeof equipmentId !== "string" || equipmentId === "") {
    return { ok: false, error: NOT_FOUND_ERROR };
  }

  const parsed = equipmentFormSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssueMessage(parsed.error) };

  const values = toWriteInput(parsed.data);
  if (!values) return { ok: false, error: "Provjeri cijenu, polog i odabir slike." };

  if (!(await categoryExists(values.write.categoryId))) {
    return { ok: false, error: "Odabrana kategorija ne postoji." };
  }

  try {
    // Ownership is re-checked here, right before the write.
    const owned = await findOwnedEquipment(equipmentId, access.provider.id);
    if (!owned) return { ok: false, error: NOT_FOUND_ERROR };

    const updated = await updateOwnedEquipment(
      equipmentId,
      access.provider.id,
      values.write,
    );
    if (!updated) return { ok: false, error: NOT_FOUND_ERROR };

    await upsertPrimaryImage(equipmentId, values.imageUrl, values.write.name);

    await writeProviderAudit({
      actorUserId: access.user.id,
      eventType: "equipment.updated",
      entityType: "equipment",
      entityId: equipmentId,
      meta: { slug: owned.slug, priceCents: values.write.priceCents },
    });

    revalidateCatalog(owned.slug);
    return { ok: true, redirectTo: "/moja-oprema?uspjeh=azurirano" };
  } catch (error) {
    console.error("[moja-oprema] izmjena stroja nije uspjela", error);
    return { ok: false, error: GENERIC_ERROR };
  }
}

export async function toggleEquipmentActiveAction(
  equipmentId: string,
): Promise<ToggleActiveResult> {
  const access = await requireProviderForAction();
  if (!access.ok) return { ok: false, error: access.error };

  try {
    const owned = await findOwnedEquipment(equipmentId, access.provider.id);
    if (!owned) return { ok: false, error: NOT_FOUND_ERROR };

    const next = !owned.isActive;
    const changed = await setEquipmentActive(equipmentId, access.provider.id, next);
    if (!changed) return { ok: false, error: NOT_FOUND_ERROR };

    await writeProviderAudit({
      actorUserId: access.user.id,
      eventType: next ? "equipment.activated" : "equipment.deactivated",
      entityType: "equipment",
      entityId: equipmentId,
      meta: { slug: owned.slug },
    });

    revalidateCatalog(owned.slug);
    return { ok: true, isActive: next };
  } catch (error) {
    console.error("[moja-oprema] promjena statusa nije uspjela", error);
    return { ok: false, error: GENERIC_ERROR };
  }
}

export async function removeEquipmentAction(
  equipmentId: string,
): Promise<ProviderActionResult> {
  const access = await requireProviderForAction();
  if (!access.ok) return { ok: false, error: access.error };

  try {
    const owned = await findOwnedEquipment(equipmentId, access.provider.id);
    if (!owned) return { ok: false, error: NOT_FOUND_ERROR };

    const blocking = await countBlockingReservations(equipmentId);
    if (blocking > 0) {
      return {
        ok: false,
        error: `Stroj ima ${blocking} ${blockingReservationsPhrase(blocking)} pa se ne može ukloniti. Prvo ih riješi ili deaktiviraj stroj.`,
      };
    }

    const removed = await softDeleteEquipment(equipmentId, access.provider.id);
    if (!removed) return { ok: false, error: NOT_FOUND_ERROR };

    await writeProviderAudit({
      actorUserId: access.user.id,
      eventType: "equipment.removed",
      entityType: "equipment",
      entityId: equipmentId,
      meta: { slug: owned.slug, name: owned.name },
    });

    revalidateCatalog(owned.slug);
    return { ok: true };
  } catch (error) {
    console.error("[moja-oprema] uklanjanje stroja nije uspjelo", error);
    return { ok: false, error: GENERIC_ERROR };
  }
}

async function decide(
  reservationId: string,
  decision: "confirmed" | "rejected",
): Promise<ProviderActionResult> {
  const access = await requireProviderForAction();
  if (!access.ok) return { ok: false, error: access.error };

  if (typeof reservationId !== "string" || reservationId === "") {
    return { ok: false, error: "Zahtjev nije pronađen." };
  }

  try {
    const owned = await findOwnedReservation(reservationId, access.provider.id);
    if (!owned) return { ok: false, error: "Zahtjev nije pronađen." };
    if (owned.status !== "pending") return { ok: false, error: STALE_ERROR };

    const changed = await decideReservation(reservationId, access.provider.id, decision);
    if (!changed) return { ok: false, error: STALE_ERROR };

    await writeProviderAudit({
      actorUserId: access.user.id,
      eventType: decision === "confirmed" ? "reservation.confirmed" : "reservation.rejected",
      entityType: "reservation",
      entityId: reservationId,
      meta: { equipmentId: owned.equipmentId, from: "pending", to: decision },
    });

    // Mail the customer about the decision; the status change is already
    // committed, so a mail failure must never fail the action.
    try {
      await sendReservationDecision(reservationId, decision);
    } catch (error) {
      console.error("[zahtjevi] slanje e-pošte o odluci nije uspjelo", error);
    }

    revalidatePath("/zahtjevi");
    revalidatePath("/moja-oprema");
    return { ok: true };
  } catch (error) {
    console.error("[zahtjevi] promjena statusa nije uspjela", error);
    return { ok: false, error: GENERIC_ERROR };
  }
}

export async function confirmReservationAction(
  reservationId: string,
): Promise<ProviderActionResult> {
  return decide(reservationId, "confirmed");
}

export async function rejectReservationAction(
  reservationId: string,
): Promise<ProviderActionResult> {
  return decide(reservationId, "rejected");
}
