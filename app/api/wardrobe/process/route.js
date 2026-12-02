import { supabaseAdmin } from "@/lib/supabase-admin";
import { requireUser } from "@/lib/auth";
import Anthropic from "@anthropic-ai/sdk";
import { checkImageSafety } from "@/lib/image-safety";

// ── Constants ────────────────────────────────────────────────────────────────
const CATEGORIES = ["Top", "Bottom", "Dress", "Outerwear", "Shoes", "Accessory", "Bag", "Other"];
const SEASONS    = ["Spring", "Summer", "Fall", "Winter", "All-season"];
const COLORS     = ["Black", "White", "Cream", "Beige", "Brown", "Gray", "Navy", "Forest", "Pastels", "Bold", "Other"];

const DAILY_UPLOAD_LIMIT = 20;

// ── Throttle ─────────────────────────────────────────────────────────────────
async function checkThrottle(userId) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count, error } = await supabaseAdmin
    .from("wardrobe_items")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", since);
  if (error) {
    console.error("[wardrobe/process] throttle query error:", error);
    return { allowed: true, count: null }; // fail-open on query errors
  }
  return { allowed: (count ?? 0) < DAILY_UPLOAD_LIMIT, count: count ?? 0 };
}

// ── Garment metadata detection (Claude vision) ───────────────────────────────
// Returns { category, color, seasons } with whitelist validation, or null on failure.
async function detectMetadata(base64, mediaType) {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  let message;
  try {
    message = await client.messages.create({
      model:      "claude-haiku-4-5-20251001",
      max_tokens: 256,
      messages: [
        {
          role: "user",
          content: [
            {
              type:   "image",
              source: { type: "base64", media_type: mediaType, data: base64 },
            },
            {
              type: "text",
              text: `Analyse this clothing item photo and return a JSON object with exactly these three fields:

"category": pick the single best match from ${JSON.stringify(CATEGORIES)}
  How to tell Top from Outerwear:
  - "Outerwear" is ONLY a layer worn over other clothes: coats, trench coats, puffers, parkas, blazers, cardigans, classic jackets (denim/leather/bomber/utility) that open fully down the front and have a boxy or straight cut meant to go over a top.
  - "Top" is anything worn as the main upper piece, even if it has a collar, buttons, or jacket-like fabric: blouses, shirts, sweaters, tees, tanks, bodysuits, and structured or fitted pieces such as denim tops, peplum tops, puff-sleeve tops, corset or cinched-waist tops, button-front tops that are fitted, shaped at the waist, or only partly button.
  - When a denim, leather, or tweed piece could be either, look at the cut: fitted/shaped/puff-sleeved/peplum = Top; boxy/straight layering piece = Outerwear. If still unsure, choose Top.
"color": pick the single best match from ${JSON.stringify(COLORS)} based on the dominant colour
"seasons": an array of the most appropriate values from ${JSON.stringify(SEASONS)}

Return only the raw JSON object — no markdown, no explanation.`,
            },
          ],
        },
      ],
    });
  } catch (err) {
    console.error("[wardrobe/process] Claude error:", err);
    return null;
  }

  try {
    const raw     = message.content[0]?.text?.trim() ?? "";
    const jsonStr = raw.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
    const parsed  = JSON.parse(jsonStr);
    return {
      category: CATEGORIES.includes(parsed.category) ? parsed.category : null,
      color:    COLORS.includes(parsed.color)         ? parsed.color    : null,
      seasons:  (parsed.seasons ?? []).filter((s) => SEASONS.includes(s)),
    };
  } catch (err) {
    console.error("[wardrobe/process] Claude parse error:", err);
    return null;
  }
}

// ── Route handler ────────────────────────────────────────────────────────────
// Pipeline: throttle → photo safety → Claude vision tagging → return (background removal is on-device).
// Never deletes the user's local photo on failure — every failure returns *something*
// the client can save with.
export async function POST(request) {
  const auth = await requireUser(request);
  if (auth.response) return auth.response;
  const { userId } = auth;

  const { imageBase64, mediaType } = await request.json();

  if (!imageBase64 || !mediaType) {
    return Response.json({ error: "Missing required fields" }, { status: 400 });
  }

  // 1. Daily upload throttle (counts saved items in the last 24h)
  const throttle = await checkThrottle(userId);
  if (!throttle.allowed) {
    return Response.json({
      error:   "daily-limit",
      message: `You've added ${throttle.count} items in the last 24 hours. Daily limit is ${DAILY_UPLOAD_LIMIT} — try again tomorrow.`,
      limit:   DAILY_UPLOAD_LIMIT,
    }, { status: 429 });
  }

  // 1b. Photo safety: nothing unsafe is stored, sent on, or shown. Returned as a
  // 429 with `message` because every shipped app build treats that response as
  // blocking (it disables Save and shows the message).
  const safety = await checkImageSafety(imageBase64, mediaType);
  if (!safety.allowed) {
    return Response.json(
      { error: "image-not-allowed", reason: safety.reason, message: safety.message },
      { status: 429 }
    );
  }

  const warnings = [];

  // 2. Background removal now happens on the customer's phone (Apple Vision,
  // in the app). remove.bg shut down its API on Dec 1, 2026, so photos are no
  // longer sent anywhere for this step; the original is returned as-is.
  const processedBase64    = imageBase64;
  const processedMediaType = mediaType;
  const bgRemoved          = false;

  // 3. AI metadata detection — uses bg-removed image when available (cleaner signal)
  const metadata = (await detectMetadata(processedBase64, processedMediaType)) ?? {
    category: null,
    color:    null,
    seasons:  [],
  };
  if (!metadata.category && !metadata.color && !metadata.seasons?.length) {
    warnings.push("Auto-detection didn't find clear matches — please fill in the fields manually.");
  }

  return Response.json({
    processedImage: { base64: processedBase64, mediaType: processedMediaType },
    metadata,
    bgRemoved,
    warnings,
  });
}
