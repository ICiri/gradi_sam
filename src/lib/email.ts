import nodemailer, { type Transporter } from "nodemailer";

/**
 * Mail transport for RentBuild. In development this points at Mailpit
 * (SMTP localhost:1025, web UI http://localhost:8025), which accepts
 * everything and delivers nowhere.
 */

const SMTP_HOST = process.env.SMTP_HOST ?? "localhost";
const SMTP_PORT = Number(process.env.SMTP_PORT ?? 1025);
const EMAIL_FROM = process.env.EMAIL_FROM ?? "RentBuild <noreply@rentbuild.local>";

const globalForMail = globalThis as unknown as { rentbuildMailer?: Transporter };

export function getTransport(): Transporter {
  if (!globalForMail.rentbuildMailer) {
    globalForMail.rentbuildMailer = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: false,
      // Mailpit has no auth and no certificate worth trusting.
      ignoreTLS: true,
      tls: { rejectUnauthorized: false },
    });
  }
  return globalForMail.rentbuildMailer;
}

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

export async function sendMail(message: MailMessage): Promise<void> {
  await getTransport().sendMail({
    from: EMAIL_FROM,
    to: message.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
  });
}

/**
 * Never let a mail failure break a user flow. Registration and password reset
 * both keep working if Mailpit is down; the failure is logged instead.
 */
export async function sendMailSafely(message: MailMessage): Promise<boolean> {
  try {
    await sendMail(message);
    return true;
  } catch (error) {
    console.error("[email] slanje nije uspjelo", {
      to: message.to,
      subject: message.subject,
      error,
    });
    return false;
  }
}

const SIGNATURE = "RentBuild, najam građevinske opreme";

function layout(title: string, paragraphs: string[], action?: { label: string; url: string }): string {
  const body = paragraphs
    .map((p) => `<p style="margin:0 0 14px;line-height:1.55;color:#101828">${p}</p>`)
    .join("");
  const button = action
    ? `<p style="margin:24px 0"><a href="${action.url}" style="background:#F4B400;color:#081220;font-weight:700;padding:12px 20px;border-radius:12px;text-decoration:none;display:inline-block">${action.label}</a></p>`
    : "";
  return `<!doctype html><html lang="hr"><body style="margin:0;padding:24px;background:#f3f4f7;font-family:Helvetica,Arial,sans-serif">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px">
    <p style="margin:0 0 20px;font-size:18px;font-weight:800;color:#081220">Rent<span style="color:#F4B400">Build</span></p>
    <h1 style="margin:0 0 16px;font-size:20px;color:#081220">${title}</h1>
    ${body}
    ${button}
    <p style="margin:24px 0 0;font-size:12px;color:#667085">${SIGNATURE}</p>
  </div>
</body></html>`;
}

export async function sendVerificationEmail(params: {
  to: string;
  name?: string | null;
  url: string;
}): Promise<boolean> {
  const greeting = params.name ? `Pozdrav ${params.name},` : "Pozdrav,";
  const text = [
    greeting,
    "",
    "hvala što ste otvorili račun na RentBuildu. Potvrdite svoju e-poštu klikom na sljedeću adresu:",
    params.url,
    "",
    "Link vrijedi 60 minuta. Ako niste vi otvorili račun, ovu poruku možete zanemariti.",
    "",
    SIGNATURE,
  ].join("\n");

  return sendMailSafely({
    to: params.to,
    subject: "Potvrdite svoju e-poštu za RentBuild",
    text,
    html: layout(
      "Potvrdite svoju e-poštu",
      [
        greeting,
        "hvala što ste otvorili račun na RentBuildu. Potvrdite svoju e-poštu da biste se mogli prijaviti.",
        "Link vrijedi 60 minuta. Ako niste vi otvorili račun, ovu poruku možete zanemariti.",
      ],
      { label: "Potvrdi e-poštu", url: params.url },
    ),
  });
}

export async function sendResetPasswordEmail(params: {
  to: string;
  name?: string | null;
  url: string;
}): Promise<boolean> {
  const greeting = params.name ? `Pozdrav ${params.name},` : "Pozdrav,";
  const text = [
    greeting,
    "",
    "zaprimili smo zahtjev za promjenu lozinke na vašem RentBuild računu. Novu lozinku možete postaviti na:",
    params.url,
    "",
    "Link vrijedi 60 minuta. Ako niste vi zatražili promjenu, ništa ne morate učiniti, lozinka ostaje nepromijenjena.",
    "",
    SIGNATURE,
  ].join("\n");

  return sendMailSafely({
    to: params.to,
    subject: "Promjena lozinke za RentBuild",
    text,
    html: layout(
      "Postavite novu lozinku",
      [
        greeting,
        "zaprimili smo zahtjev za promjenu lozinke na vašem RentBuild računu.",
        "Link vrijedi 60 minuta. Ako niste vi zatražili promjenu, ništa ne morate učiniti, lozinka ostaje nepromijenjena.",
      ],
      { label: "Postavi novu lozinku", url: params.url },
    ),
  });
}
