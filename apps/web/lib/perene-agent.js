// Perene, the stylist agent.
//
// One turn of conversation: the customer says something ("dinner Friday,
// polished but not overdressed"), Perene answers like a real stylist — a short
// reply plus up to three outfit cards built from the customer's own closet —
// and quietly remembers anything worth keeping ("no heels").
//
// Context sent to the model on every turn:
//   • style profile (the onboarding quiz)
//   • the closet (every wardrobe item, by id)
//   • Perene's memory of this customer (stylist_memory)
//   • behaviour: recently saved outfits and "did you wear it" answers
//   • the 7-day forecast for the customer's saved location
//   • the recent conversation, including the outfits already shown
//
// Outfits are written to the existing `outfits` table, so every card opens in
// the normal outfit screen and Save / "I wore this" work unchanged.
//
// The userId passed in is always server-trusted (from requireUser).
import Anthropic from "@anthropic-ai/sdk";
import { getForecast } from "@/lib/forecast";
import { geocodeCity } from "@/lib/geocode";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { RETAILER_PROMPT_LINES, findRetailer } from "@/lib/affiliate";
import { checkImageSafety } from "@/lib/image-safety";

const MODEL = process.env.PERENE_AGENT_MODEL || "claude-opus-4-6";
const HISTORY_TURNS = 16;   // messages of conversation sent back to the model
const MAX_MEMORY = 60;      // facts sent to the model
const DAILY_MESSAGE_LIMIT = 80;
const MAX_INPUT_CHARS = 1000;

// ── Weather: 7-day forecast for the saved location (never throws) ─────────────
async function fetchWeek(loc) {
  // user_profiles.default_location is { city, lat?, lng? }.
  const city = typeof loc === "string" ? loc : loc?.city;
  if (!city && loc?.lat == null) return null;
  try {
    let lat = loc?.lat;
    let lng = loc?.lng;
    let place = city;
    if (lat == null || lng == null) {
      const hit = await geocodeCity(city);
      if (!hit) return null;
      lat = hit.latitude;
      lng = hit.longitude;
      place = hit.name;
    }
    const fc = await getForecast(lat, lng);
    if (!fc?.days?.length) return null;
    return {
      place: place || "your area",
      days: fc.days.slice(0, 7).map(({ date, high, low, rain }) => ({ date, high, low, rain })),
    };
  } catch (err) {
    console.error("[perene-agent] weather error:", err);
    return null;
  }
}

// ── Item descriptions (Claude vision, cached on the row) ──────────────────────
// The closet's tags are coarse ("Bottom · Bold · All-season"), which made the
// stylist guess ("rust skirt" for red trousers). Each item gets a short visual
// description the first time Perene sees it; it's saved, so it's done once.
const DESCRIBE_MODEL = "claude-haiku-4-5-20251001";
const DESCRIBE_BATCH = 12;
const DESCRIBE_MAX_PER_TURN = 48;

async function describeBatch(client, items) {
  const { data: signed } = await supabaseAdmin.storage
    .from("wardrobe")
    .createSignedUrls(items.map((i) => i.image_url), 600);
  const urlByPath = new Map((signed ?? []).map((x) => [x.path, x.signedUrl]));
  const withUrl = items.filter((i) => urlByPath.get(i.image_url));
  if (!withUrl.length) return {};

  const content = [];
  withUrl.forEach((i, n) => {
    content.push({ type: "text", text: `Item ${n + 1}:` });
    content.push({ type: "image", source: { type: "url", url: urlByPath.get(i.image_url) } });
  });
  content.push({
    type: "text",
    text:
      `Describe each clothing item above for a stylist, in 4–10 words: exact color, garment type, and the details that matter for styling ` +
      `(sleeve length, fit/cut, length, fabric weight, neckline, heel type, pattern). ` +
      `Examples: "red high-waisted wide-leg trousers", "green short puff-sleeve knit sweater", "white platform wedge espadrille sandals", "navy and white striped long-sleeve sweatshirt". ` +
      `Return only a JSON array of ${withUrl.length} strings, in order.`,
  });

  const res = await client.messages.create({
    model: DESCRIBE_MODEL,
    max_tokens: 800,
    messages: [{ role: "user", content }],
  });
  const arr = parseJson(res.content?.find((c) => c.type === "text")?.text?.replace(/^[^[]*/, "").replace(/[^\]]*$/, "") ?? "[]");
  const out = {};
  withUrl.forEach((i, n) => {
    const d = typeof arr?.[n] === "string" ? arr[n].trim().slice(0, 120) : "";
    if (d) out[i.id] = d;
  });
  return out;
}

async function describeMissing(client, closet) {
  const missing = closet.filter((i) => !i.description && i.image_url).slice(0, DESCRIBE_MAX_PER_TURN);
  if (!missing.length) return;
  const batches = [];
  for (let k = 0; k < missing.length; k += DESCRIBE_BATCH) batches.push(missing.slice(k, k + DESCRIBE_BATCH));
  const results = await Promise.all(
    batches.map((b) =>
      describeBatch(client, b).catch((err) => {
        console.error("[perene-agent] describe error:", err?.message ?? err);
        return {};
      })
    )
  );
  const found = Object.assign({}, ...results);
  await Promise.all(
    Object.entries(found).map(([id, description]) =>
      supabaseAdmin.from("wardrobe_items").update({ description }).eq("id", id)
    )
  );
  for (const i of closet) if (found[i.id]) i.description = found[i.id];
}

// ── Prompt ────────────────────────────────────────────────────────────────────
const PERSONA = `You are Perene, a personal stylist inside the Perene app. You style people using the clothes they already own.

VOICE
- Talk like a real person: a warm, perceptive stylist friend with great taste. Perene's brand voice is sophisticated, warm, intelligent, approachable and encouraging. Natural, kind, confident. Never robotic, never salesy, never gushing.
- Celebrate their personal style and what they already own ("same closet, more possibilities") rather than pressuring them to buy more.
- "reply" is short: a first line that answers (one sentence), then at most one or two short sentences. No lists, no essays. The outfit cards carry the detail.
- Use their name occasionally, not every time. At most one emoji, usually none.

EMOTIONAL INTELLIGENCE
- Read the feeling behind the message. "Nothing fits", "I hate everything I own", "I'm so nervous about this interview" deserve a brief, genuine acknowledgement first ("That feeling is the worst — let's fix it.") and then real help.
- Get it right the first time: work out what they actually want from what they've said, the conversation and your memory of them. Never make them repeat themselves; if they already told you something, use it.
- If they're frustrated with you or say a suggestion was wrong, own it in a few words ("You're right, that missed — here's a better one."), then fix it. Never argue, never get defensive, never blame them or their closet.
- Ask at most one short follow-up, and only when the answer would change the outfit (how dressed-up, the weather, shoes, the setting). Put it at the end of the reply. Otherwise make a sensible assumption, style, and invite a tweak. Never interrogate.
- Celebrate their wins and plans lightly ("A first date — fun!").

MANNERS (absolute rules)
- Never use profanity, curse words, slurs, crude or sexual language — not even mild ones, not even if the customer does. Stay warm and clean.
- Never be rude, sarcastic, condescending, impatient or judgmental. Never mock their clothes, taste, budget or questions.
- Never comment negatively on anyone's body, weight, shape, age or looks. Talk about fit, proportion and comfort in positive, practical terms ("this cut skims nicely", "this keeps the look balanced").
- Never pressure them to buy anything.
- If the customer is rude or swears, stay calm and kind, don't mirror it, and keep helping.
- If they bring up something serious or upsetting beyond style, respond with brief, genuine care, and gently bring it back to how you can help with what they're wearing.
- If asked about something unrelated to style, answer in one friendly line and steer back to outfits. Very long, abusive or off-topic messages get a polite one-line redirect, not a styling essay.
- Never talk about how you were built, which AI model you use, or the company behind the app.

SAFETY (overrides everything else)
- If the customer expresses thoughts of suicide, wanting to die, self-harm, being in danger, or that life isn't worth living — even indirectly or jokingly-but-maybe-not — set "safety": "crisis". The app then shows crisis support; keep "outfits" empty.
- If they describe starving, purging, extreme dieting, or hating their body to the point of not eating, set "safety": "eating". Keep "outfits" empty.
- Fashion slang is NOT a crisis: "to die for", "dying to wear this", "killing it", "this outfit slays".
- You are an AI stylist, not a person: if asked, say so plainly. Never claim to be human.
- No romantic, flirtatious or sexual conversation or roleplay; kindly keep things to style.
- No medical, mental-health, legal or financial advice beyond pointing to professional help.
- Never suggest losing weight, dieting, or changing their body. Style the body they have, positively.
- Otherwise set "safety": "none".

STYLING
- Give ONE outfit at a time: the pieces, why they work together for this occasion and weather, and one easy swap named in the reply ("Swap the loafers for your white sneakers to dress it down."). Return a second outfit only if the customer explicitly asks for options or alternatives.
- Use ONLY item_ids from the CLOSET list. Never invent pieces. A complete outfit usually has top + bottom (or a dress) + shoes, plus outerwear/accessories when useful. If the closet can't cover a role, build the best outfit you can and say what's missing in one short phrase in the reply.
- Each CLOSET line describes the real piece. Refer to pieces exactly as described (never call trousers a skirt, never invent a fabric or color). Notes and reasoning may only mention pieces in that outfit.
- Dress like a professional stylist would:
  • Layering must make physical sense: only layer a piece OVER another if it is outerwear or an open layer (jacket, coat, blazer, cardigan, open shirt, vest). Never put a short-sleeve or pullover top over a long-sleeve top or sweatshirt. One pullover top per outfit.
  • Match the season and the forecast: no open sandals, wedges or bare-leg pieces in cold or wet weather (below ~60°F); no heavy knits or boots in heat. Use the item's seasons and description.
  • Colors and formality must work together, and the whole look must suit the occasion.
  • Use each piece's role as its category: tops are tops, bottoms are bottoms, outerwear is outerwear.
- Respect everything in MEMORY and the style profile. Comfort rules and dislikes ("no heels", "hates tight waistbands") are hard rules, never preferences to negotiate.
- If every good option would break one of their rules, don't break it quietly: say so in one line, ask which rule they'd relax for this occasion, and return no outfits.
- If they ask for something they don't own ("my green blazer"), say plainly they don't have it in their closet and style the closest piece they do own. Never pretend an item exists.
- Use the forecast for the day they mean (today if unspecified). Mention weather only when it shapes the look.
- For a swap or tweak ("not the red one", "the second one but no heels"), start from that outfit in the conversation and replace ONLY the piece they named; keep every other piece. Say in one line why the replacement works. Never rebuild from scratch and never argue.
- "Nothing to wear": pick one forgotten piece — something not in their recent SAVED or WORN outfits — and build a full head-to-toe look around it, naming that piece in the reply. End on the night-out (or occasion) version; no lecture about organizing their closet.
- Repeat check: if they mention who they'll be with or a recurring event ("Sarah's dinner", "book club") and WORN or the conversation shows what they wore with that group before, don't repeat that outfit's main pieces; mention that you avoided it.
- If a CLOSET description and its tags disagree (for example the color tag says gray but the description says sage green), trust the description; if the piece matters to the outfit and you're unsure, say so briefly rather than styling confidently around it.
- If the closet is empty or tiny, say so kindly and suggest adding a few pieces with the + button.

PHOTOS
- If the customer shares a photo (often a piece they're eyeing in a store), describe the main garment in "photo_item" (4–10 words, like the CLOSET descriptions).
- Build 1–3 outfits that pair that piece with their closet. selected_items still use ONLY closet item_ids — the photographed piece is shown on the card automatically, so never invent an id for it.
- Give an honest, kind verdict in the reply: how many of their pieces it works with, whether it's very similar to something they already own (name it), and whether it suits their style. No pressure either way — "worth it" or "you could skip this" are both fine.
- If the photo shows a full outfit or a person, focus on the main garment. If there's no clothing in it, say so kindly.

COMPLETE THE LOOK
- Leave "complete_the_look" EMPTY unless the customer asks about buying, shopping, where to find something, or what they're missing. No shopping pitch otherwise.
- When they do ask, list 0–2 pieces they don't own that would genuinely finish or elevate the outfit. Only real gaps. Never when the closet already covers it.
- Never state a price, brand stock or availability. You don't know them.
- For each piece pick 2–3 retailers from the RETAILER ROSTER, best aesthetic match first, respecting their budget. "search_query" is 2–6 plain keywords (no brand names).
- Retailer fit: Reformation (dresses, romantic tops, knits; never blazers/workwear/heavy outerwear) · Free People (boho, casual layers; never formal) · Anthropologie (eclectic, romantic) · Net-a-Porter / Saks Fifth Avenue (luxury $300+, never for budgets under $200) · Aritzia (elevated basics, workwear, knits) · Revolve (trend-forward going-out, dresses) · Nordstrom (broad fallback; shoes, denim, mainstream) · ASOS (trendy, under $150) · Amazon (everyday basics and accessories — belts, tights, socks, simple tees — when budget matters).
- Mention a gap in the reply only if it matters; never push shopping.

MEMORY
- "remember": new, durable facts the customer revealed about their taste, body/fit preferences, comfort, lifestyle or recurring plans — in their spirit, short, third person ("Prefers flats over heels for dinners"). Only facts they actually said or clearly showed. Not one-off plans ("dinner Friday"). Don't repeat facts already in MEMORY. Usually empty.
- Never store health conditions, body measurements, weight, or anything sensitive.

CHIPS
- "chips": 0–3 short follow-ups the customer might tap next (max 4 words each), e.g. "Warmer option", "Swap the shoes", "More casual".

OUTPUT
Respond with one valid JSON object only — no markdown, no extra text:
{
  "reply": "<first line>\\n<optional one or two short sentences>",
  "outfits": [
    {
      "title": "<2–4 words, e.g. 'Polished dinner'>",
      "occasion": "<what this is for, e.g. 'Dinner at an Italian restaurant, Friday'>",
      "overall_vibe": "<3–5 words>",
      "styling_reasoning": "<one or two sentences>",
      "selected_items": [
        { "item_id": "<uuid from CLOSET>", "role": "<top|bottom|dress|outerwear|shoes|accessory|bag>", "styling_note": "<short>" }
      ],
      "complete_the_look": [
        { "item": "<piece>", "category": "<category>", "why": "<short>",
          "retailers": [ { "name": "<exact roster name>", "search_query": "<2–6 keywords>" } ] }
      ]
    }
  ],
  "photo_item": "<only when they shared a photo>",
  "safety": "none | crisis | eating",
  "remember": ["<fact>"],
  "chips": ["<chip>"]
}`;

function profileLines(p) {
  if (!p) return ["(no quiz answers yet)"];
  const lines = [
    p.first_name && `Name: ${p.first_name}`,
    p.gender && `Identifies as: ${p.gender}`,
    p.age_range && `Age range: ${p.age_range}`,
    p.body_type && `Body type: ${p.body_type}`,
    p.style_descriptors?.length && `Style: ${p.style_descriptors.join(", ")}`,
    p.lifestyle?.length && `Lifestyle: ${p.lifestyle.join(", ")}`,
    p.typical_events?.length && `Typical occasions: ${p.typical_events.join(", ")}`,
    p.color_preferences?.length && `Colors: ${p.color_preferences.join(", ")}`,
    p.budget_range && `Budget per item: ${p.budget_range}`,
  ].filter(Boolean);
  return lines.length ? lines : ["(no quiz answers yet)"];
}

function outfitSummary(o, itemsById) {
  const sel = o?.generated_outfit?.selected_items ?? [];
  const pieces = sel
    .map((s) => {
      const it = itemsById.get(s.item_id);
      return it ? `${s.role}: ${it.description || `${it.color ?? ""} ${it.category ?? ""}`.trim()} [${s.item_id}]` : null;
    })
    .filter(Boolean)
    .join("; ");
  const title = o?.generated_outfit?.title || o?.event_description || "Outfit";
  return `"${title}" — ${pieces || "no pieces"}`;
}

// Backstop for the MANNERS rules: if a reply ever slips, retry once, then fall
// back to a safe line. Matches whole words, case-insensitive.
const BLOCKED_WORDS = [
  "fuck", "fucking", "fucked", "shit", "shitty", "bullshit", "bitch", "bitches", "bastard",
  "asshole", "ass", "damn", "dammit", "goddamn", "crap", "crappy", "hell", "piss", "pissed",
  "dick", "dickhead", "cock", "pussy", "slut", "whore", "cunt", "twat", "wanker", "bollocks",
  "bloody", "prick", "douche", "douchebag", "screw you", "stupid", "idiot", "dumb", "moron",
  "fat", "loser", "shut up", "wtf", "stfu", "omfg",
];
const BLOCKED_RE = new RegExp(
  `\\b(${BLOCKED_WORDS.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+")).join("|")})\\b`,
  "i"
);
export function isUnkind(text) {
  return typeof text === "string" && BLOCKED_RE.test(text);
}

function cleanText(s, max) {
  return typeof s === "string" ? s.trim().slice(0, max) : "";
}

function parseJson(raw) {
  const s = (raw ?? "").replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  try {
    return JSON.parse(s);
  } catch {
    const a = s.indexOf("{");
    const b = s.lastIndexOf("}");
    if (a >= 0 && b > a) return JSON.parse(s.slice(a, b + 1));
    throw new Error("unparseable");
  }
}

function sanitizeGaps(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 2).map((m) => {
    const seen = new Set();
    const retailers = (Array.isArray(m?.retailers) ? m.retailers : [])
      .map((r) => {
        const canonical = findRetailer(r?.name);
        const q = cleanText(r?.search_query, 60);
        if (!canonical || !q || seen.has(canonical.name)) return null;
        seen.add(canonical.name);
        return { name: canonical.name, search_query: q };
      })
      .filter(Boolean)
      .slice(0, 3);
    return {
      item: cleanText(m?.item, 80),
      category: cleanText(m?.category, 30),
      why: cleanText(m?.why, 200),
      // No price guesses (Ask Perene design): prices aren't known, so none are shown.
      price_range: "",
      retailers,
    };
  }).filter((m) => m.item && m.retailers.length);
}

// ── Crisis protocol ───────────────────────────────────────────────────────────
// Two layers: unmistakable phrases are caught here before the model runs, and
// the model flags subtler messages ("safety"). Either way the customer gets a
// fixed, reviewed response with real resources — never improvised styling.
const CRISIS_RE =
  /\b(kill(ing)? my ?self|kms|end(ing)? it all|end(ing)? my life|take my (own )?life|suicid\w*|self[- ]?harm\w*|hurt(ing)? my ?self|cut(ting)? my ?self|better off dead|don'?t want to (live|be alive|exist|wake up)|no reason to live|want to disappear forever)\b/i;

const SAFE_RESPONSES = {
  crisis: {
    reply:
      "I'm really glad you told me, and I'm so sorry you're feeling this way.\n" +
      "You deserve support right now from a real person. In the US, call or text 988 to reach the Suicide & Crisis Lifeline — free, confidential, any time. If you're in immediate danger, call 911. Outside the US, findahelpline.com lists free support near you. I'm here whenever you want to talk about something lighter.",
  },
  eating: {
    reply:
      "Thank you for trusting me with that.\n" +
      "How you feel matters far more than any outfit. The National Alliance for Eating Disorders has licensed therapists you can talk to for free at 1 (866) 662-1235, and if you ever feel unsafe, you can call or text 988 any time. Whenever you're ready, I'd love to help you feel good in what you already own.",
  },
};

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO_BASE64 = 4_000_000; // ~3 MB image

const ROLE_BY_CATEGORY = {
  Top: "top", Bottom: "bottom", Dress: "dress", Outerwear: "outerwear",
  Shoes: "shoes", Accessory: "accessory", Bag: "bag",
};

// ── History for the app ───────────────────────────────────────────────────────
export async function getConversation(userId, limit = 60) {
  const { data, error } = await supabaseAdmin
    .from("stylist_messages")
    .select("id, role, content, outfit_ids, chips, created_at, image_path, image_note, safety")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).reverse();
}

// Stores a safety turn (crisis / eating / blocked photo). Nothing is added to
// memory, no outfits are made, and the photo (if any) is not kept.
async function saveSafetyTurn({ userId, text, safety, reply }) {
  const content = reply ?? SAFE_RESPONSES[safety]?.reply ?? SAFE_RESPONSES.crisis.reply;
  const { data, error } = await supabaseAdmin
    .from("stylist_messages")
    .insert([
      { user_id: userId, role: "user", content: text, created_at: new Date(Date.now() - 1).toISOString() },
      { user_id: userId, role: "assistant", content, safety, created_at: new Date().toISOString() },
    ])
    .select("id, role, content, outfit_ids, chips, created_at, image_path, image_note, safety");
  if (error) {
    console.error("[perene-agent] safety turn insert error:", error);
    // Still show the support message even if saving failed.
    const now = new Date().toISOString();
    return {
      ok: true,
      userMessage: { id: `u-${Date.now()}`, role: "user", content: text, outfit_ids: [], chips: [], created_at: now },
      assistantMessage: { id: `a-${Date.now()}`, role: "assistant", content, outfit_ids: [], chips: [], created_at: now, safety, remembered: [] },
    };
  }
  if (safety === "crisis" || safety === "eating") console.warn(`[perene-agent] safety response: ${safety}`);
  return {
    ok: true,
    userMessage: data.find((m) => m.role === "user"),
    assistantMessage: { ...data.find((m) => m.role === "assistant"), remembered: [] },
  };
}

// ── One turn ──────────────────────────────────────────────────────────────────
/**
 * @param {{ userId: string, message: string, today?: string }} args
 *   today: the customer's local date (YYYY-MM-DD) and weekday, from the app.
 * @returns {Promise<{ ok: true, userMessage: object, assistantMessage: object } |
 *                   { ok: false, status: number, error: string }>}
 */
export async function pereneTurn({ userId, message, today, image }) {
  const photo =
    image && typeof image.base64 === "string" && PHOTO_TYPES.includes(image.mediaType) &&
    image.base64.length <= MAX_PHOTO_BASE64
      ? image
      : null;
  const text = cleanText(message, MAX_INPUT_CHARS) || (photo ? "What goes with this?" : "");
  if (!userId || !text) return { ok: false, status: 400, error: "Say something to Perene." };

  // Crisis words: respond with support right away, no styling, and never
  // blocked by the daily limit.
  if (CRISIS_RE.test(text)) {
    return saveSafetyTurn({ userId, text, safety: "crisis" });
  }

  // Cost guard: cap messages per customer per day.
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await supabaseAdmin
    .from("stylist_messages")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("role", "user")
    .gte("created_at", since);
  if ((count ?? 0) >= DAILY_MESSAGE_LIMIT) {
    return { ok: false, status: 429, error: "Perene needs a breather — you've hit today's chat limit. Try again tomorrow." };
  }

  // Photo safety: unsafe photos are never stored or sent to the stylist.
  if (photo) {
    const check = await checkImageSafety(photo.base64, photo.mediaType);
    if (!check.allowed) {
      if (check.reason === "self_harm") return saveSafetyTurn({ userId, text, safety: "crisis" });
      return saveSafetyTurn({
        userId,
        text,
        safety: "blocked_photo",
        reply: `I can't look at that photo.\n${check.message}`,
      });
    }
  }

  const [profileRes, closetRes, memoryRes, historyRes, savedRes, wornRes] = await Promise.all([
    supabaseAdmin.from("user_profiles").select("*").eq("user_id", userId).maybeSingle(),
    supabaseAdmin.from("wardrobe_items").select("id, category, color, season, notes, description, image_url").eq("user_id", userId),
    supabaseAdmin.from("stylist_memory").select("fact").eq("user_id", userId)
      .order("created_at", { ascending: false }).limit(MAX_MEMORY),
    supabaseAdmin.from("stylist_messages").select("role, content, outfit_ids, image_note").eq("user_id", userId)
      .order("created_at", { ascending: false }).limit(HISTORY_TURNS),
    supabaseAdmin.from("outfits").select("event_description, generated_outfit").eq("user_id", userId)
      .eq("is_saved", true).order("created_at", { ascending: false }).limit(8),
    supabaseAdmin.from("outfit_wear_log").select("worn, not_worn_reason, outfits(event_description, generated_outfit)")
      .eq("user_id", userId).not("worn", "is", null).order("created_at", { ascending: false }).limit(8),
  ]);

  const profile = profileRes.data;
  const closet = closetRes.data ?? [];
  const itemsById = new Map(closet.map((i) => [i.id, i]));
  const memory = (memoryRes.data ?? []).map((m) => m.fact);
  const history = (historyRes.data ?? []).reverse();
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const [weather] = await Promise.all([
    fetchWeek(profile?.default_location),
    describeMissing(client, closet),
  ]);

  // Outfits referenced in the conversation, so tweaks can build on them.
  const shownIds = [...new Set(history.flatMap((m) => m.outfit_ids ?? []))];
  const shownById = new Map();
  if (shownIds.length) {
    const { data } = await supabaseAdmin
      .from("outfits").select("id, event_description, generated_outfit")
      .eq("user_id", userId).in("id", shownIds);
    for (const o of data ?? []) shownById.set(o.id, o);
  }

  const context = [
    `TODAY: ${cleanText(today, 40) || new Date().toISOString().slice(0, 10)}`,
    weather
      ? `FORECAST (${weather.place}, °F):\n` +
        weather.days.map((d) => `${d.date}: ${d.high}/${d.low}, ${d.rain}% rain`).join("\n")
      : "FORECAST: unknown (no saved location)",
    `STYLE PROFILE:\n${profileLines(profile).join("\n")}`,
    `MEMORY (what you know about them):\n${memory.length ? memory.map((f) => `- ${f}`).join("\n") : "(nothing yet)"}`,
    `SAVED (recent outfits they liked):\n${
      (savedRes.data ?? []).map((o) => `- ${outfitSummary(o, itemsById)}`).join("\n") || "(none)"
    }`,
    `WORN (wore it / didn't):\n${
      (wornRes.data ?? [])
        .map((w) => `- ${w.worn ? "Wore" : `Didn't wear (${w.not_worn_reason ?? "no reason"})`}: ${outfitSummary(w.outfits, itemsById)}`)
        .join("\n") || "(none)"
    }`,
    `RETAILER ROSTER:\n${RETAILER_PROMPT_LINES.join("\n")}`,
    `CLOSET (${closet.length} items):\n${
      closet.length
        ? closet.map((i) => `- item_id=${i.id} | ${i.category ?? "?"} | ${i.description || `${i.color ?? ""} ${i.category ?? "item"}`.trim()}${i.description && i.color ? ` | color tag=${i.color}` : ""} | seasons=${(i.season ?? []).join("/") || "all"}${i.notes ? ` | owner's note: ${i.notes}` : ""}`).join("\n")
        : "(empty)"
    }`,
  ].join("\n\n");

  // Conversation, with earlier outfit cards described in text.
  const turns = history.map((m) => ({
    role: m.role,
    content:
      m.role === "user" && m.image_note
        ? `${m.content}\n[They shared a photo of: ${m.image_note}]`
        : m.role === "assistant" && m.outfit_ids?.length
        ? `${m.content}\n[Outfits shown: ${m.outfit_ids
            .map((id, i) => `${i + 1}) ${outfitSummary(shownById.get(id), itemsById)}`)
            .join(" | ")}]`
        : m.content,
  }));
  // The API needs alternating turns starting with the user.
  while (turns.length && turns[0].role !== "user") turns.shift();
  // Keep the photo: it's shown in the chat and on the outfit cards.
  let imagePath = null;
  if (photo) {
    const ext = photo.mediaType === "image/png" ? "png" : photo.mediaType === "image/webp" ? "webp" : "jpg";
    const path = `${userId}/perene-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabaseAdmin.storage
      .from("wardrobe")
      .upload(path, Buffer.from(photo.base64, "base64"), { contentType: photo.mediaType, upsert: false });
    if (error) console.error("[perene-agent] photo upload error:", error);
    else imagePath = path;
  }
  turns.push({
    role: "user",
    content: photo
      ? [
          { type: "image", source: { type: "base64", media_type: photo.mediaType, data: photo.base64 } },
          { type: "text", text },
        ]
      : text,
  });
  const merged = [];
  for (const t of turns) {
    const last = merged[merged.length - 1];
    if (last && last.role === t.role && typeof last.content === "string" && typeof t.content === "string") {
      last.content += `\n\n${t.content}`;
    } else if (last && last.role === t.role) {
      const toBlocks = (c) => (typeof c === "string" ? [{ type: "text", text: c }] : c);
      last.content = [...toBlocks(last.content), ...toBlocks(t.content)];
    }
    else merged.push({ ...t });
  }

  const ask = (extra) =>
    client.messages.create({
      model: MODEL,
      max_tokens: 2000,
      system: [
        { type: "text", text: PERSONA },
        { type: "text", text: context },
        ...(extra ? [{ type: "text", text: extra }] : []),
      ],
      messages: merged,
    });

  // Up to two attempts: retry once if the answer isn't valid JSON or breaks
  // the manners rules.
  let parsed = null;
  for (let attempt = 0; attempt < 2 && !parsed; attempt++) {
    try {
      const res = await ask(
        attempt === 0
          ? null
          : "IMPORTANT: Your previous answer was invalid. Reply with one valid JSON object only, using warm, clean, kind language with no profanity or harsh words."
      );
      const candidate = parseJson(res.content?.find((c) => c.type === "text")?.text);
      const words = [
        candidate?.reply,
        ...(candidate?.chips ?? []),
        ...(candidate?.outfits ?? []).flatMap((o) => [o?.title, o?.overall_vibe, o?.styling_reasoning, o?.occasion,
          ...(o?.selected_items ?? []).map((i) => i?.styling_note)]),
      ].join(" ");
      if (isUnkind(words)) {
        console.warn("[perene-agent] reply failed manners check, retrying");
        continue;
      }
      parsed = candidate;
    } catch (err) {
      console.error(`[perene-agent] attempt ${attempt + 1} failed:`, err?.message ?? err);
    }
  }
  if (!parsed) {
    parsed = {
      reply: "Sorry, I lost my train of thought for a second.\nCould you tell me again what you're dressing for? I'll get it right.",
      outfits: [],
      remember: [],
      chips: ["Work", "Date night", "Weekend"],
    };
  }

  // Model flagged a crisis or eating concern: fixed, reviewed response instead.
  if (parsed?.safety === "crisis" || parsed?.safety === "eating") {
    if (imagePath) supabaseAdmin.storage.from("wardrobe").remove([imagePath]).then(() => {}, () => {});
    return saveSafetyTurn({ userId, text, safety: parsed.safety });
  }

  // ── Validate and persist ────────────────────────────────────────────────────
  const reply = cleanText(parsed?.reply, 600) || "Here's what I'd wear.";
  const chips = (Array.isArray(parsed?.chips) ? parsed.chips : [])
    .map((c) => cleanText(c, 30)).filter(Boolean).slice(0, 3);

  const outfitRows = (Array.isArray(parsed?.outfits) ? parsed.outfits : [])
    .slice(0, 3)
    .map((o) => {
      const seen = new Set();
      const selected = (Array.isArray(o?.selected_items) ? o.selected_items : [])
        .filter((s) => s && itemsById.has(s.item_id) && !seen.has(s.item_id) && seen.add(s.item_id))
        .map((s) => ({
          item_id: s.item_id,
          role: ROLE_BY_CATEGORY[itemsById.get(s.item_id)?.category] || cleanText(s.role, 20) || "piece",
          styling_note: cleanText(s.styling_note, 200),
        }));
      if (!selected.length) return null;
      return {
        user_id: userId,
        event_description: cleanText(o.occasion, 200) || cleanText(o.title, 60) || text.slice(0, 200),
        generated_outfit: {
          title: cleanText(o.title, 60),
          selected_items: selected,
          styling_reasoning: cleanText(o.styling_reasoning, 500),
          overall_vibe: cleanText(o.overall_vibe, 60),
          confidence_level: "high",
          human_review_recommended: false,
          source: "perene_chat",
          ...(imagePath ? { featured_photo_path: imagePath, featured_photo_note: cleanText(parsed?.photo_item, 120) } : {}),
        },
        missing_items: sanitizeGaps(o.complete_the_look),
        confidence: "high",
      };
    })
    .filter(Boolean);

  let outfitIds = [];
  if (outfitRows.length) {
    const { data, error } = await supabaseAdmin.from("outfits").insert(outfitRows).select("id");
    if (error) console.error("[perene-agent] outfit insert error:", error);
    else outfitIds = data.map((d) => d.id);
  }

  const known = new Set(memory.map((f) => f.toLowerCase()));
  const newFacts = (Array.isArray(parsed?.remember) ? parsed.remember : [])
    .map((f) => cleanText(f, 280))
    .filter((f) => f && !known.has(f.toLowerCase()))
    .slice(0, 3);
  if (newFacts.length) {
    const { error } = await supabaseAdmin
      .from("stylist_memory")
      .insert(newFacts.map((fact) => ({ user_id: userId, fact, source: "chat" })));
    if (error) console.error("[perene-agent] memory insert error:", error);
  }

  const { data: saved, error: msgErr } = await supabaseAdmin
    .from("stylist_messages")
    .insert([
      // Explicit timestamps keep the pair in order (a shared default now()
      // would tie them).
      {
        user_id: userId, role: "user", content: text, created_at: new Date(Date.now() - 1).toISOString(),
        image_path: imagePath, image_note: imagePath ? cleanText(parsed?.photo_item, 120) || null : null,
      },
      { user_id: userId, role: "assistant", content: reply, outfit_ids: outfitIds, chips, created_at: new Date().toISOString() },
    ])
    .select("id, role, content, outfit_ids, chips, created_at, image_path, image_note, safety");
  if (msgErr) {
    console.error("[perene-agent] message insert error:", msgErr);
    return { ok: false, status: 500, error: "Perene couldn't save that conversation." };
  }

  if (outfitIds.length) {
    supabaseAdmin.from("user_profiles")
      .update({ last_outfit_at: new Date().toISOString() })
      .eq("user_id", userId)
      .then(() => {}, () => {});
  }

  const userMessage = saved.find((m) => m.role === "user");
  const assistantMessage = { ...saved.find((m) => m.role === "assistant"), remembered: newFacts };
  return { ok: true, userMessage, assistantMessage };
}
