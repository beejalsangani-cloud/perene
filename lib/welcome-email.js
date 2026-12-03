// Waitlist welcome email, sent from info@myperene.com through Google Workspace.
//
// Needs two Vercel env vars (skipped silently until both exist):
//   SMTP_USER  — info@myperene.com
//   SMTP_PASS  — a Google app password for that account
//
// Plain inline-styled HTML so it renders the same in Gmail, Apple Mail and Outlook.

import nodemailer from "nodemailer";
import { INSTAGRAM_URL, INSTAGRAM_HANDLE, WAITLIST_PERK, SUPPORT_EMAIL } from "@/lib/site";
import { unsubscribeApiUrl, unsubscribePageUrl } from "@/lib/unsubscribe";

const SITE = "https://myperene.com";
const FOREST = "#2A3D2E";
const CREAM = "#F5F1E8";
const LIME = "#C4E552";
const GOLD = "#C9A87C";

export function welcomeEmailConfigured() {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
}

export const WELCOME_SUBJECT = "You're on the Perene list ✦";

export function welcomeEmailText(to) {
  return [
    "You're on the list.",
    "",
    "Thanks for joining the Perene waitlist. We'll email you the day Perene lands on the App Store.",
    "",
    "As a thank-you, your first month of Perene is on us.",
    "",
    "What's coming:",
    "1. Snap your closet. Perene tags color, fit, and vibe for you.",
    "2. Take the style quiz.",
    "3. Get dressed: daily outfits from clothes you already own, styled for your weather and your plans.",
    "",
    `Follow along for a first look: ${INSTAGRAM_URL}`,
    "",
    "Beejal",
    "Founder, Perene",
    "",
    `You're getting this because you joined the waitlist at ${SITE}.`,
    `Unsubscribe: ${unsubscribePageUrl(to)}`,
  ].join("\n");
}

export function welcomeEmailHtml(to) {
  const font = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
  const serif = "Georgia, 'Times New Roman', serif";
  const step = (n, title, body) => `
    <tr>
      <td valign="top" style="padding:0 14px 18px 0;width:34px;">
        <div style="width:30px;height:30px;border-radius:15px;background:${LIME};color:${FOREST};font:bold 14px ${font};line-height:30px;text-align:center;">${n}</div>
      </td>
      <td valign="top" style="padding:0 0 18px 0;font:15px/1.55 ${font};color:${FOREST};">
        <strong style="font-family:${serif};font-size:17px;">${title}</strong><br>
        <span style="color:#5b6a5e;">${body}</span>
      </td>
    </tr>`;

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${WELCOME_SUBJECT}</title></head>
<body style="margin:0;padding:0;background:${CREAM};">
  <div style="display:none;max-height:0;overflow:hidden;">We'll email you the day Perene lands on the App Store. ${WAITLIST_PERK}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM};">
    <tr><td align="center" style="padding:28px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden;">
        <tr><td align="center" style="background:${FOREST};padding:34px 24px;">
          <img src="${SITE}/email/wordmark-cream.png" width="180" alt="Perene" style="display:block;border:0;width:180px;height:auto;">
        </td></tr>
        <tr><td style="padding:36px 36px 8px 36px;">
          <p style="margin:0 0 6px 0;font:600 12px ${font};letter-spacing:2px;text-transform:uppercase;color:${GOLD};">Welcome</p>
          <h1 style="margin:0 0 16px 0;font:bold 30px/1.2 ${serif};color:${FOREST};">You&rsquo;re on the list.</h1>
          <p style="margin:0 0 22px 0;font:16px/1.6 ${font};color:#3d4c40;">
            Thanks for joining the Perene waitlist. We&rsquo;ll email you the day Perene lands on the App Store.
          </p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM};border-radius:14px;">
            <tr><td style="padding:18px 20px;font:15px/1.5 ${font};color:${FOREST};">
              <span style="color:${GOLD};">✦</span>&nbsp; <strong>As a thank-you,</strong> your first month of Perene is on us.
            </td></tr>
          </table>
        </td></tr>
        <tr><td style="padding:28px 36px 6px 36px;">
          <p style="margin:0 0 16px 0;font:600 12px ${font};letter-spacing:2px;text-transform:uppercase;color:${GOLD};">What&rsquo;s coming</p>
          <table role="presentation" cellpadding="0" cellspacing="0">
            ${step(1, "Snap your closet", "Perene tags color, fit, and vibe for you.")}
            ${step(2, "Take the style quiz", "A few quick questions about your style and where life takes you.")}
            ${step(3, "Get dressed", "Daily outfits from clothes you already own, styled for your weather and your plans.")}
          </table>
        </td></tr>
        <tr><td align="center" style="padding:8px 36px 34px 36px;">
          <a href="${INSTAGRAM_URL}" style="display:inline-block;background:${FOREST};color:${CREAM};font:600 15px ${font};text-decoration:none;padding:14px 26px;border-radius:999px;">Follow ${INSTAGRAM_HANDLE} for a first look</a>
        </td></tr>
        <tr><td style="padding:0 36px 34px 36px;font:15px/1.6 ${font};color:#3d4c40;">
          <p style="margin:0;font-family:${serif};font-style:italic;font-size:17px;color:${FOREST};">Beejal</p>
          <p style="margin:2px 0 0 0;font-size:13px;color:#7a867c;">Founder, Perene</p>
        </td></tr>
      </table>
      <p style="max-width:520px;margin:18px auto 0 auto;font:12px/1.6 ${font};color:#8a948b;text-align:center;">
        You&rsquo;re getting this because you joined the waitlist at
        <a href="${SITE}" style="color:#8a948b;">myperene.com</a>.
        Questions: <a href="mailto:${SUPPORT_EMAIL}" style="color:#8a948b;">${SUPPORT_EMAIL}</a><br>
        <a href="${unsubscribePageUrl(to)}" style="color:#8a948b;">Unsubscribe</a>
      </p>
    </td></tr>
  </table>
</body>
</html>`;
}

let transporter = null;
function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: {
        user: process.env.SMTP_USER.trim(),
        pass: process.env.SMTP_PASS.replace(/\s+/g, ""), // Google shows it with spaces
      },
    });
  }
  return transporter;
}

// Never throws: a failed welcome email must not fail the sign-up.
export async function sendWelcomeEmail(to) {
  if (!welcomeEmailConfigured()) return false;
  try {
    await getTransporter().sendMail({
      from: `"Perene" <${process.env.SMTP_USER.trim()}>`,
      to,
      replyTo: process.env.SMTP_USER.trim(),
      subject: WELCOME_SUBJECT,
      text: welcomeEmailText(to),
      html: welcomeEmailHtml(to),
      // One-click unsubscribe in Gmail / Apple Mail (RFC 8058).
      headers: {
        "List-Unsubscribe": `<${unsubscribeApiUrl(to)}>, <mailto:${SUPPORT_EMAIL}?subject=Unsubscribe>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    });
    return true;
  } catch (err) {
    console.error("[welcome-email] send failed:", err?.message ?? err);
    return false;
  }
}
