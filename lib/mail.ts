import { NAME } from "./brand.ts";

/** Where links in emails point. Never taken from the request, which a visitor could forge. */
function appUrl() {
  const url = process.env.APP_URL || (process.env.NODE_ENV === "production" ? "" : "http://localhost:3000");
  if (!url) throw new Error("APP_URL is not set");
  return url.replace(/\/+$/, "");
}

/** False only in development without an email key, when emails are printed where the app runs instead. */
export const mailOn = () => !!process.env.RESEND_API_KEY || process.env.NODE_ENV === "production";

async function send(to: string, subject: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV === "production") throw new Error("RESEND_API_KEY is not set");
    console.log(`\n--- Email to ${to} (not sent: no RESEND_API_KEY) ---\n${subject}\n\n${text}\n---\n`);
    return;
  }
  const res = await fetch(`${process.env.RESEND_BASE_URL || "https://api.resend.com"}/emails`, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from: process.env.MAIL_FROM || `${NAME} <onboarding@resend.dev>`, to: [to], subject, text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`email service answered ${res.status}`);
}

/** True when the email went out. Failures are logged without the address or the link. */
async function attempt(work: () => Promise<void>) {
  try { await work(); return true; } catch (e) {
    console.error("email not sent:", e instanceof Error ? e.message : "unknown error");
    return false;
  }
}

export const sendVerify = (to: string, token: string, next: string) => attempt(() => send(to, `Confirm your email for ${NAME}`,
  `Confirm your email to start using ${NAME}:\n\n${appUrl()}/verify?token=${token}&next=${encodeURIComponent(next)}\n\nThe link works for 24 hours. If you didn't join ${NAME}, ignore this email.`));

export const sendReset = (to: string, token: string) => attempt(() => send(to, `Reset your ${NAME} password`,
  `Choose a new password:\n\n${appUrl()}/reset?token=${token}\n\nThe link works once, for one hour. If you didn't ask for this, ignore this email and your password stays the same.`));
