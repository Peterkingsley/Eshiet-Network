import { config } from "./core.js";
type Message = { to: string; subject: string; html: string };
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
function emailLayout(preheader: string, content: string) {
  return `<!doctype html><html><head><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"></head><body style="margin:0;background:#eef2f7;color:#071225;font-family:Arial,Helvetica,sans-serif"><div style="display:none;max-height:0;overflow:hidden">${preheader}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f7;padding:28px 12px"><tr><td align="center"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid #d7e0ec;border-radius:22px;overflow:hidden"><tr><td style="background:#071225;padding:26px 30px"><div style="font-size:24px;font-weight:800;color:#ffffff;letter-spacing:-1px"><span style="color:#ffcc23">●</span><span style="color:#ffffff">●</span> Eshiet</div><div style="margin-left:37px;margin-top:2px;font-size:9px;letter-spacing:2px;color:#cbd6e6">NETWORK</div></td></tr><tr><td style="padding:42px 34px 38px">${content}</td></tr><tr><td style="background:#f5f7fa;padding:22px 30px;color:#52606e;font-size:12px;line-height:1.6">Eshiet Network · Unlimited Data Bundles<br><a href="${config.ORIGIN}" style="color:#145a9c">Visit Eshiet Network</a> &nbsp;·&nbsp; Support &nbsp;·&nbsp; Privacy</td></tr></table><p style="font-size:11px;color:#718096;margin:18px 0">You received this email because you used or purchased an Eshiet Network service.</p></td></tr></table></body></html>`;
}
export async function sendTransactional(message: Message) {
  if (!process.env.RESEND_API_KEY) {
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
export const sendVerification = (to: string, link: string, name = "there") =>
  sendTransactional({
    to,
    subject: "Verify your Eshiet Network email",
    html: emailLayout("One quick step: verify your Eshiet Network email.", `<p style="margin:0 0 12px;color:#145a9c;font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase">Welcome to Eshiet Network</p><h1 style="margin:0 0 18px;font-size:34px;line-height:1.08;letter-spacing:-1px;color:#071225">Verify your email</h1><p style="font-size:16px;line-height:1.65;color:#334b68">Hi ${escapeHtml(name)},</p><p style="font-size:16px;line-height:1.65;color:#334b68">Thanks for creating your Eshiet Network account. Verify your email to activate your account and start managing your connection.</p><p style="margin:30px 0"><a href="${config.ORIGIN}${link}" style="display:inline-block;background:#ffcc23;color:#071225;text-decoration:none;font-weight:700;padding:16px 24px;border-radius:28px">Verify my email</a></p><p style="font-size:13px;line-height:1.6;color:#718096">This link expires in 24 hours. If you did not create this account, you can safely ignore this email.</p>`),
  });
export const sendPasswordReset = (to: string, link: string) =>
  sendTransactional({
    to,
    subject: "Reset your Eshiet Network password",
    html: `<p>This link expires in 30 minutes.</p><p><a href="${config.ORIGIN}${link}">Reset password</a></p>`,
  });
export const sendCoupon = (to: string, plan: string, code: string, devices: number) =>
  sendTransactional({
    to,
    subject: `Your Eshiet ${plan} access code`,
    html: emailLayout(
      "Your access code is ready.",
      `<h1>Your Eshiet Unlimited Bundle is ready</h1><p>${escapeHtml(plan)} unlimited · ${devices} device${devices === 1 ? "" : "s"}</p><p>Connect to Eshiet Network and choose “I have a code.” Enter this code on each device you want to connect:</p><p style="font-size:24px;font-weight:700;letter-spacing:2px">${escapeHtml(code)}</p><p>You can share this code with someone else. It expires according to the plan purchased.</p><p><a href="${config.ORIGIN}/connect">How to connect</a></p>`,
    ),
  });
