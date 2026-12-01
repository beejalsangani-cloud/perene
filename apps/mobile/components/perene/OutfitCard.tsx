import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSaveOutfit } from "~/hooks/useSaveOutfit";
import { success, tap } from "~/lib/haptics";
import type { PereneOutfit } from "~/hooks/usePerene";

export const OUTFIT_CARD_WIDTH = 248;

// A cream outfit card inside Perene's chat: the closet pieces in a 2×2 grid,
// a title and vibe, and Save / Open. Cream (not green) so clothing colours
// read true against the forest-green chat.
export function OutfitCard({ data, index }: { data: PereneOutfit; index: number }) {
  const router = useRouter();
  const save = useSaveOutfit();
  const { outfit, pieces } = data;
  const [saved, setSaved] = useState(!!outfit.is_saved);
  const title = outfit.generated_outfit?.title || `Look ${index + 1}`;
  const vibe = outfit.generated_outfit?.overall_vibe;
  const grid = pieces.slice(0, 4);

  return (
    <Pressable
      onPress={() => router.push(`/outfits/${outfit.id}`)}
      style={{ width: OUTFIT_CARD_WIDTH }}
      className="overflow-hidden rounded-3xl bg-cream active:opacity-90"
    >
      <View className="flex-row flex-wrap bg-white">
        {grid.map((p) => (
          <View key={p.id} style={{ width: "50%", aspectRatio: 1 }} className="p-1.5">
            {p.signedUrl ? (
              <Image
                source={{ uri: p.signedUrl }}
                style={{ width: "100%", height: "100%" }}
                contentFit="contain"
                transition={150}
              />
            ) : (
              <View className="flex-1 rounded-xl bg-forest/5" />
            )}
          </View>
        ))}
      </View>
      <View className="px-4 pb-4 pt-3">
        <Text className="text-[10px] font-sans-semibold uppercase tracking-[2px] text-gold">
          Look {index + 1}
          {pieces.length > 4 ? ` · ${pieces.length} pieces` : ""}
        </Text>
        <Text numberOfLines={1} className="mt-1 font-display text-lg text-forest">
          {title}
        </Text>
        {vibe ? (
          <Text numberOfLines={1} className="mt-0.5 text-xs font-sans text-forest/60">
            {vibe}
          </Text>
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
            <Ionicons name={saved ? "heart" : "heart-outline"} size={14} color={saved ? "#C4E552" : "#2A3D2E"} />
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
