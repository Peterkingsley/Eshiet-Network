import { config, local } from "./core.js";
type Message = { to: string; subject: string; html: string };
export async function sendTransactional(message: Message) {
  if (local || !process.env.RESEND_API_KEY) {
    console.info(`[email-sandbox] ${message.subject}`);
    return { sandbox: true };
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || "Eshiet Network <onboarding@resend.dev>",
      ...message,
    }),
  });
  if (!response.ok) throw new Error(`Email provider returned ${response.status}`);
  return { sandbox: false, id: ((await response.json()) as { id?: string }).id };
}
export const sendVerification = (to: string, link: string) =>
  sendTransactional({
    to,
    subject: "Verify your Eshiet Network email",
    html: `<p>Verify your email to use Eshiet Network.</p><p><a href="${config.ORIGIN}${link}">Verify email</a></p>`,
  });
export const sendPasswordReset = (to: string, link: string) =>
  sendTransactional({
    to,
    subject: "Reset your Eshiet Network password",
    html: `<p>This link expires in 30 minutes.</p><p><a href="${config.ORIGIN}${link}">Reset password</a></p>`,
  });
