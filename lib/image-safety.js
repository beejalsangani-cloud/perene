// Photo safety check, run on every image a customer sends us (closet uploads
// and photos shared with Perene) BEFORE it is stored, sent to remove.bg, or
// shown anywhere.
//
// Blocks: nudity or sexual content, exposed intimate areas, sexualised images
// of anyone who may be a minor, graphic violence, gore, self-harm imagery,
// hate symbols, drugs, weapons used threateningly.
// Allows: clothing on its own (including lingerie and swimwear as products),
// people wearing clothes (mirror selfies, outfit photos), shoes, accessories.
//
// Fails CLOSED: if the check can't run, the photo is not accepted.
import Anthropic from "@anthropic-ai/sdk";

const MODEL = "claude-haiku-4-5-20251001";

const PROMPT = `You are the safety filter for Perene, a wardrobe and personal-styling app. Customers upload photos of their clothes, or of themselves wearing outfits.

Classify the image. Reply with ONLY a JSON object:
{"allowed": true|false, "reason": "<one of: ok, nudity, sexual, minor_safety, violence, self_harm, hate, drugs, weapons, other>"}

Set "allowed": false if the image contains ANY of:
- nudity or partial nudity of a real person (exposed genitals, buttocks, or female nipples), or a person in a sexually suggestive pose or context
- sexual content of any kind
- anyone who appears to be under 18 in revealing clothing, underwear, swimwear, or any suggestive context (reason "minor_safety")
- graphic violence, gore, injuries, or blood
- self-harm imagery (reason "self_harm")
- hate symbols or extremist imagery
- illegal drugs or drug use
- weapons being brandished or used threateningly

Set "allowed": true for normal content, including:
- clothing, shoes, bags and accessories on their own (lingerie, underwear and swimwear photographed as products, flat or on a hanger, are fine)
- adults wearing clothing, including swimwear in a normal non-sexual context, mirror selfies, outfit photos
- closets, store displays, mannequins, product photos, screenshots of clothing
- images with no clothing at all that are otherwise harmless (reason "ok")

When unsure whether a person is nude or a minor is shown in a revealing way, choose "allowed": false.`;

const MESSAGES = {
  self_harm:
    "We can't accept this photo. If you're going through something hard, you can call or text 988 (US) any time to talk to someone.",
  default:
    "This photo can't be added to Perene. Please upload a photo of clothing or an outfit, like a top on a hanger or a mirror selfie.",
};

/**
 * @param {string} base64   image data (no data: prefix)
 * @param {string} mediaType image/jpeg | image/png | image/webp
 * @returns {Promise<{ allowed: boolean, reason: string, message?: string }>}
 */
export async function checkImageSafety(base64, mediaType) {
  if (!base64 || !mediaType) return { allowed: false, reason: "other", message: MESSAGES.default };
  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const res = await client.messages.create({
      model: MODEL,
      max_tokens: 60,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mediaType, data: base64 } },
            { type: "text", text: PROMPT },
          ],
        },
      ],
    });
    const text = res.content?.find((c) => c.type === "text")?.text ?? "";
    const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    if (json?.allowed === true) return { allowed: true, reason: "ok" };
    const reason = typeof json?.reason === "string" ? json.reason : "other";
    console.warn("[image-safety] blocked:", reason);
    return { allowed: false, reason, message: MESSAGES[reason] ?? MESSAGES.default };
  } catch (err) {
    console.error("[image-safety] check failed (blocking):", err?.message ?? err);
    return {
      allowed: false,
      reason: "unavailable",
      message: "We couldn't check this photo just now. Please try again in a moment.",
    };
  }
}
