// Signed unsubscribe links for emails Perene sends itself (the waitlist
// welcome email). Mailchimp campaigns carry Mailchimp's own unsubscribe link.
//
// The token is an HMAC of the address, so a link only works for the address
// it was sent to. Keyed off MAILCHIMP_API_KEY (already set in Vercel); if that
// key is rotated, old links stop working and people can reply to unsubscribe.

import crypto from "node:crypto";

const SITE = "https://myperene.com";

function secret() {
  return `perene-unsubscribe:${process.env.MAILCHIMP_API_KEY ?? ""}`;
}

export function normalizeEmail(email) {
  return String(email ?? "").trim().toLowerCase();
}

export function unsubscribeToken(email) {
  return crypto.createHmac("sha256", secret()).update(normalizeEmail(email)).digest("base64url").slice(0, 32);
}

export function verifyUnsubscribeToken(email, token) {
  const expected = Buffer.from(unsubscribeToken(email));
  const given = Buffer.from(String(token ?? ""));
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

// The address travels base64url-encoded so plain emails don't sit in URLs/logs.
export function encodeAddress(email) {
  return Buffer.from(normalizeEmail(email)).toString("base64url");
}

export function decodeAddress(u) {
  try {
    return normalizeEmail(Buffer.from(String(u ?? ""), "base64url").toString("utf8"));
  } catch {
    return "";
  }
}

function query(email) {
  return `u=${encodeAddress(email)}&t=${unsubscribeToken(email)}`;
}

// Page with a confirm button (link scanners can't unsubscribe anyone by visiting it).
export function unsubscribePageUrl(email) {
  return `${SITE}/unsubscribe?${query(email)}`;
}

// One-click endpoint for the List-Unsubscribe header (RFC 8058, POST only).
export function unsubscribeApiUrl(email) {
  return `${SITE}/api/unsubscribe?${query(email)}`;
}
