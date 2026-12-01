import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Outfit, WardrobeItem } from "@perene/shared";
import { supabase } from "~/lib/supabase";
import { apiPost } from "~/lib/api";
import { useAuth } from "~/context/AuthContext";

// Perene, the stylist agent — data layer.
//   • conversation + memory are read straight from Supabase (RLS-scoped)
//   • a turn goes through POST /api/perene/chat (server holds the AI key)

export interface PereneMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  outfit_ids: string[];
  chips: string[];
  created_at: string;
  remembered?: string[];
  pending?: boolean;
}

export interface PereneOutfitPiece extends WardrobeItem {
  signedUrl: string | null;
}

export interface PereneOutfit {
  outfit: Outfit & { generated_outfit: (Outfit["generated_outfit"] & { title?: string }) | null };
  pieces: PereneOutfitPiece[];
}

export interface MemoryFact {
  id: string;
  fact: string;
  source: "chat" | "user";
  created_at: string;
}

const CONVO_KEY = ["perene", "conversation"];
const MEMORY_KEY = ["perene", "memory"];

export function usePereneConversation() {
  const { user } = useAuth();
  return useQuery({
    queryKey: CONVO_KEY,
    enabled: !!user,
    queryFn: async (): Promise<PereneMessage[]> => {
      const { data, error } = await supabase
        .from("stylist_messages")
        .select("id, role, content, outfit_ids, chips, created_at")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(60);
      if (error) throw error;
      return ((data ?? []) as PereneMessage[]).reverse();
    },
  });
}

// Outfit cards for one assistant message: the outfits plus their closet
// pieces with signed image URLs.
export function usePereneOutfits(ids: string[]) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["perene", "outfits", ids.join(",")],
    enabled: !!user && ids.length > 0,
    staleTime: 30 * 60 * 1000,
    queryFn: async (): Promise<PereneOutfit[]> => {
      const { data: outfits, error } = await supabase
        .from("outfits")
        .select("*")
        .in("id", ids)
        .eq("user_id", user!.id);
      if (error) throw error;
      const rows = (outfits ?? []) as PereneOutfit["outfit"][];

      const itemIds = [
        ...new Set(rows.flatMap((o) => (o.generated_outfit?.selected_items ?? []).map((s) => s.item_id))),
      ];
      let byId = new Map<string, PereneOutfitPiece>();
      if (itemIds.length) {
        const { data: items } = await supabase
          .from("wardrobe_items")
          .select("*")
          .in("id", itemIds)
          .eq("user_id", user!.id);
        const list = (items ?? []) as WardrobeItem[];
        const { data: signed } = list.length
          ? await supabase.storage.from("wardrobe").createSignedUrls(list.map((i) => i.image_url), 3600)
          : { data: [] };
        const urlByPath = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
        byId = new Map(list.map((i) => [i.id, { ...i, signedUrl: urlByPath.get(i.image_url) ?? null }]));
      }

      // Keep the order Perene chose.
      return ids
        .map((id) => rows.find((r) => r.id === id))
        .filter((o): o is PereneOutfit["outfit"] => !!o)
        .map((o) => ({
          outfit: o,
          pieces: (o.generated_outfit?.selected_items ?? [])
            .map((s) => byId.get(s.item_id))
            .filter((p): p is PereneOutfitPiece => !!p),
        }));
    },
  });
}

function todayLabel() {
  const d = new Date();
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const weekday = d.toLocaleDateString("en-US", { weekday: "long" });
  return `${iso} (${weekday})`;
}

export function useSendToPerene() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (message: string) =>
      apiPost<{ userMessage: PereneMessage; assistantMessage: PereneMessage }>("/api/perene/chat", {
        message,
        today: todayLabel(),
      }),
    onMutate: async (message: string) => {
      await queryClient.cancelQueries({ queryKey: CONVO_KEY });
      const prev = queryClient.getQueryData<PereneMessage[]>(CONVO_KEY);
      const optimistic: PereneMessage = {
        id: `pending-${Date.now()}`,
        role: "user",
        content: message,
        outfit_ids: [],
        chips: [],
        created_at: new Date().toISOString(),
        pending: true,
      };
      queryClient.setQueryData<PereneMessage[]>(CONVO_KEY, (cur) => [...(cur ?? []), optimistic]);
      return { prev, optimisticId: optimistic.id };
    },
    onSuccess: ({ userMessage, assistantMessage }, _msg, ctx) => {
      queryClient.setQueryData<PereneMessage[]>(CONVO_KEY, (cur) => [
        ...(cur ?? []).filter((m) => m.id !== ctx?.optimisticId),
        userMessage,
        assistantMessage,
      ]);
      if (assistantMessage.remembered?.length) {
        queryClient.invalidateQueries({ queryKey: MEMORY_KEY });
      }
    },
    onError: (_err, _msg, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(CONVO_KEY, ctx.prev);
    },
  });
}

export function useClearConversation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("stylist_messages").delete().eq("user_id", user!.id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.setQueryData(CONVO_KEY, []),
  });
}

export function usePereneMemory() {
  const { user } = useAuth();
  return useQuery({
    queryKey: MEMORY_KEY,
    enabled: !!user,
    queryFn: async (): Promise<MemoryFact[]> => {
      const { data, error } = await supabase
        .from("stylist_memory")
        .select("id, fact, source, created_at")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as MemoryFact[];
    },
  });
}

export function useAddMemory() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (fact: string) => {
      const { error } = await supabase
        .from("stylist_memory")
        .insert({ user_id: user!.id, fact: fact.trim().slice(0, 280), source: "user" });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MEMORY_KEY }),
  });
}

export function useDeleteMemory() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    // Pass an id to forget one fact, or nothing to forget everything.
    mutationFn: async (id?: string) => {
      let q = supabase.from("stylist_memory").delete().eq("user_id", user!.id);
      if (id) q = q.eq("id", id);
      const { error } = await q;
      if (error) throw error;
    },
    onMutate: async (id?: string) => {
      await queryClient.cancelQueries({ queryKey: MEMORY_KEY });
      const prev = queryClient.getQueryData<MemoryFact[]>(MEMORY_KEY);
      queryClient.setQueryData<MemoryFact[]>(MEMORY_KEY, (cur) => (id ? (cur ?? []).filter((m) => m.id !== id) : []));
      return { prev };
    },
    onError: (_e, _id, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(MEMORY_KEY, ctx.prev);
    },
  });
}
