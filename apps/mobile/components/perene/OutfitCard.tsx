import { useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSaveOutfit } from "~/hooks/useSaveOutfit";
import { success, tap } from "~/lib/haptics";
import type { PereneOutfit } from "~/hooks/usePerene";
import { buildShopUrl } from "~/lib/affiliate";

export const OUTFIT_CARD_WIDTH = 248;

// A cream outfit card inside Perene's chat: the closet pieces in a 2×2 grid,
// a title and vibe, and Save / Open. Cream (not green) so clothing colours
// read true against the forest-green chat.
export function OutfitCard({ data, index }: { data: PereneOutfit; index: number }) {
  const router = useRouter();
  const save = useSaveOutfit();
  const { outfit, pieces, featuredUrl } = data;
  const [saved, setSaved] = useState(!!outfit.is_saved);
  const title = outfit.generated_outfit?.title || `Look ${index + 1}`;
  const vibe = outfit.generated_outfit?.overall_vibe;
  // A photographed piece ("saw this at the mall") leads the grid.
  type Tile = { key: string; url: string | null; featured?: boolean };
  const tiles: Tile[] = [
    ...(featuredUrl ? [{ key: "featured", url: featuredUrl, featured: true }] : []),
    ...pieces.map((p) => ({ key: p.id, url: p.signedUrl })),
  ].slice(0, 4);
  const gap = (outfit.missing_items ?? []).find((m) => m.retailers?.length);
  const gapLinks = (gap?.retailers ?? [])
    .map((r) => ({ name: r.name, url: buildShopUrl({ retailer: r.name, query: r.search_query }) }))
    .filter((r): r is { name: string; url: string } => !!r.url)
    .slice(0, 2);

  return (
    <Pressable
      onPress={() => router.push(`/outfits/${outfit.id}`)}
      style={{ width: OUTFIT_CARD_WIDTH }}
      className="overflow-hidden rounded-3xl bg-cream active:opacity-90"
    >
      <View className="flex-row flex-wrap bg-white">
        {tiles.map((t) => (
          <View key={t.key} style={{ width: "50%", aspectRatio: 1 }} className="p-1.5">
            {t.url ? (
              <Image
                source={{ uri: t.url }}
                style={{ width: "100%", height: "100%", borderRadius: t.featured ? 12 : 0 }}
                contentFit={t.featured ? "cover" : "contain"}
                transition={150}
              />
            ) : (
              <View className="flex-1 rounded-xl bg-forest/5" />
            )}
            {t.featured ? (
              <View className="absolute left-3 top-3 rounded-full bg-lime px-2 py-0.5">
                <Text className="text-[10px] font-sans-bold text-forest">This piece</Text>
              </View>
            ) : null}
          </View>
        ))}
      </View>
      <View className="px-4 pb-4 pt-3">
        <Text className="text-[10px] font-sans-semibold uppercase tracking-[2px] text-gold">
          Look {index + 1}
          {pieces.length + (featuredUrl ? 1 : 0) > 4 ? ` · ${pieces.length + (featuredUrl ? 1 : 0)} pieces` : ""}
        </Text>
        <Text numberOfLines={1} className="mt-1 font-display text-lg text-forest">
          {title}
        </Text>
        {vibe ? (
          <Text numberOfLines={1} className="mt-0.5 text-xs font-sans text-forest/60">
            {vibe}
          </Text>
        ) : null}
        {gap && gapLinks.length ? (
          <View className="mt-3 rounded-2xl bg-forest/5 px-3 py-2.5">
            <Text className="text-[10px] font-sans-semibold uppercase tracking-[1.5px] text-forest/50">
              Complete the look · We may earn a commission
            </Text>
            <Text numberOfLines={1} className="mt-0.5 text-xs font-sans-semibold text-forest">
              {gap.item}
              {gap.price_range ? <Text className="font-sans text-gold"> · {gap.price_range}</Text> : null}
            </Text>
            <View className="mt-1.5 flex-row flex-wrap gap-1.5">
              {gapLinks.map((r) => (
                <Pressable
                  key={r.name}
                  onPress={() => Linking.openURL(r.url)}
                  hitSlop={4}
                  className="flex-row items-center gap-1 rounded-full border border-forest/15 bg-white px-2.5 py-1"
                >
                  <Text className="text-[11px] font-sans-medium text-forest">{r.name}</Text>
                  <Ionicons name="arrow-forward" size={10} color="#073B25" />
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
        <View className="mt-3 flex-row gap-2">
          <Pressable
            onPress={() => {
              if (save.isPending) return;
              const next = !saved;
              (next ? success : tap)();
              setSaved(next);
              save.mutate(
                { outfitId: outfit.id, saved: next },
                { onError: () => setSaved(!next) }
              );
            }}
            hitSlop={6}
            className={`flex-1 flex-row items-center justify-center gap-1.5 rounded-full py-2 ${
              saved ? "bg-forest" : "border border-forest/20"
            }`}
          >
            <Ionicons name={saved ? "heart" : "heart-outline"} size={14} color={saved ? "#C4E552" : "#073B25"} />
            <Text className={`text-xs font-sans-semibold ${saved ? "text-cream" : "text-forest"}`}>
              {saved ? "Saved" : "Save"}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => router.push(`/outfits/${outfit.id}`)}
            hitSlop={6}
            className="flex-1 items-center justify-center rounded-full bg-lime py-2"
          >
            <Text className="text-xs font-sans-semibold text-forest">View look</Text>
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}
