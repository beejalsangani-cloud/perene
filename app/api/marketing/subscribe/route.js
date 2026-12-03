// App sign-up opt-in: "Send me styling tips and updates from Perene".
// Adds the signed-in user's own email to the Mailchimp audience, tagged "App".
// Only the verified account's address is used — never an email from the body.

import crypto from "node:crypto";
import mailchimp from "@mailchimp/mailchimp_marketing";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { requireUser } from "@/lib/auth";

const apiKey = process.env.MAILCHIMP_API_KEY;
mailchimp.setConfig({ apiKey, server: apiKey?.split("-").at(-1) });

export async function POST(request) {
  const auth = await requireUser(request);
  if (auth.response) return auth.response;

  const { data, error } = await supabaseAdmin.auth.admin.getUserById(auth.userId);
  const user = data?.user;
  if (error || !user?.email) {
    return Response.json({ error: "Account not found" }, { status: 404 });
  }

  const email = user.email.trim().toLowerCase();
  const listId = process.env.MAILCHIMP_AUDIENCE_ID;
  const hash = crypto.createHash("md5").update(email).digest("hex");

  try {
    await mailchimp.lists.setListMember(listId, hash, {
      email_address: email,
      status_if_new: "subscribed",
      status: "subscribed",
      merge_fields: user.user_metadata?.first_name ? { FNAME: user.user_metadata.first_name } : undefined,
    });
    await mailchimp.lists.updateListMemberTags(listId, hash, {
      tags: [{ name: "App", status: "active" }],
    });
  } catch (err) {
    console.error("[marketing/subscribe] Mailchimp error:", err?.status, err?.response?.text ?? err?.message);
    return Response.json({ error: "Couldn't subscribe right now" }, { status: 502 });
  }

  // Keep a record of consent on the account itself.
  await supabaseAdmin.auth.admin
    .updateUserById(auth.userId, {
      user_metadata: { ...user.user_metadata, marketing_opt_in: true, marketing_opt_in_at: new Date().toISOString() },
    })
    .catch((err) => console.error("[marketing/subscribe] metadata error:", err));

  return Response.json({ ok: true });
}
