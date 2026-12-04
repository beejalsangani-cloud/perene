// POST /api/perene/chat — one turn with Perene, the stylist agent.
// Body: { message: string, today?: "2026-12-04 (Friday)",
//         image?: { base64: string, mediaType: "image/jpeg" | "image/png" | "image/webp" } }
// Returns: { userMessage, assistantMessage } — assistantMessage.outfit_ids
// point at rows in `outfits`, which the app reads directly (RLS-scoped).
//
// Reading the conversation and the memory happens in the app via Supabase RLS
// (stylist_messages / stylist_memory select policies), so only the turn itself
// needs the server: it holds the Anthropic key and writes with service role.
import { requireUser } from "@/lib/auth";
import { pereneTurn } from "@/lib/perene-agent";

// Vercel Pro: allow slow first turns (describing a whole closet) plus one retry.
export const maxDuration = 300;

export async function POST(request) {
  const { userId, response } = await requireUser(request);
  if (response) return response;

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const result = await pereneTurn({ userId, message: body?.message, today: body?.today, image: body?.image });
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
  return Response.json({ userMessage: result.userMessage, assistantMessage: result.assistantMessage });
}
