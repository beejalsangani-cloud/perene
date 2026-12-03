// Unsubscribe from Perene emails: marks the address "unsubscribed" in the
// Mailchimp audience. POST only — used by the /unsubscribe page and by mail
// apps' one-click "Unsubscribe" (List-Unsubscribe-Post, RFC 8058).

import crypto from "node:crypto";
import mailchimp from "@mailchimp/mailchimp_marketing";
import { decodeAddress, verifyUnsubscribeToken } from "@/lib/unsubscribe";

const apiKey = process.env.MAILCHIMP_API_KEY;
mailchimp.setConfig({ apiKey, server: apiKey?.split("-").at(-1) });

export async function POST(request) {
  const { searchParams } = new URL(request.url);
  let u = searchParams.get("u");
  let t = searchParams.get("t");
  if (!u || !t) {
    try {
      const body = await request.json();
      u = body?.u;
      t = body?.t;
    } catch {}
  }

  const email = decodeAddress(u);
  if (!email || !verifyUnsubscribeToken(email, t)) {
    return Response.json({ error: "This unsubscribe link isn't valid." }, { status: 400 });
  }

  try {
    const hash = crypto.createHash("md5").update(email).digest("hex");
    await mailchimp.lists.setListMember(process.env.MAILCHIMP_AUDIENCE_ID, hash, {
      email_address: email,
      status_if_new: "unsubscribed",
      status: "unsubscribed",
    });
    return Response.json({ ok: true });
  } catch (err) {
    console.error("[unsubscribe] Mailchimp error:", err?.status, err?.response?.text ?? err?.message);
    return Response.json({ error: "Something went wrong. Reply to any Perene email and we'll remove you." }, { status: 500 });
  }
}
