import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAddMemory, useDeleteMemory, usePereneMemory } from "~/hooks/usePerene";
import { PereneAvatar } from "~/components/perene/PereneAvatar";

// "What Perene knows about you": everything the stylist has remembered, which
// the customer can add to, correct (delete + add) or wipe.
export default function PereneMemoryScreen() {
  const router = useRouter();
  const memory = usePereneMemory();
  const add = useAddMemory();
  const remove = useDeleteMemory();
  const [draft, setDraft] = useState("");
  const facts = memory.data ?? [];

  function submit() {
    const t = draft.trim();
    if (!t || add.isPending) return;
    add.mutate(t, {
      onSuccess: () => setDraft(""),
      onError: () => Alert.alert("Couldn't save", "Please try again."),
    });
  }

  return (
    <SafeAreaView className="flex-1 bg-cream" edges={["top", "bottom"]}>
      <View className="flex-row items-center px-4 pb-2 pt-1">
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          className="h-10 w-10 items-center justify-center rounded-full bg-forest/5"
          accessibilityLabel="Back"
        >
          <Ionicons name="chevron-back" size={22} color="#2A3D2E" />
        </Pressable>
      </View>

      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerClassName="px-6 pb-10" keyboardShouldPersistTaps="handled">
          <View className="flex-row items-center gap-3">
            <PereneAvatar size={44} />
            <Text className="flex-1 font-display text-3xl leading-tight text-forest">
              What Perene knows about you
            </Text>
          </View>
          <Text className="mt-3 text-sm leading-relaxed font-sans text-forest/60">
            Perene learns from your chats so every outfit feels more like you. Remove anything
            that&apos;s wrong, or tell her something new.
          </Text>

          <View className="mt-6 flex-row items-center gap-2 rounded-2xl border-2 border-forest/10 bg-white py-1 pl-4 pr-1">
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="e.g. I never wear heels"
              placeholderTextColor="rgba(42,61,46,0.35)"
              maxLength={280}
              className="flex-1 py-3 text-sm font-sans text-forest"
              onSubmitEditing={submit}
              returnKeyType="done"
            />
            <Pressable
              onPress={submit}
              disabled={!draft.trim() || add.isPending}
              className={`rounded-xl px-4 py-2.5 ${draft.trim() ? "bg-lime" : "bg-forest/5"}`}
            >
              <Text className="text-sm font-sans-semibold text-forest">Add</Text>
            </Pressable>
          </View>

          <View className="mt-6 gap-2">
            {memory.isLoading ? (
              <ActivityIndicator color="#2A3D2E" className="mt-6" />
            ) : facts.length === 0 ? (
              <View className="items-center rounded-2xl border border-dashed border-forest/15 px-6 py-8">
                <Text className="text-center text-sm font-sans text-forest/55">
                  Nothing yet. Chat with Perene and she&apos;ll start learning your style.
                </Text>
              </View>
            ) : (
              facts.map((f) => (
                <View
                  key={f.id}
                  className="flex-row items-center gap-3 rounded-2xl border border-forest/10 bg-white px-4 py-3"
                >
                  <Text className="text-lime">✦</Text>
                  <Text className="flex-1 text-sm leading-snug font-sans text-forest">{f.fact}</Text>
                  <Pressable
                    onPress={() => remove.mutate(f.id)}
                    hitSlop={10}
                    accessibilityLabel={`Forget: ${f.fact}`}
                  >
                    <Ionicons name="close" size={18} color="rgba(42,61,46,0.45)" />
                  </Pressable>
                </View>
              ))
            )}
          </View>

          {facts.length > 0 ? (
            <Pressable
              onPress={() =>
                Alert.alert("Forget everything?", "Perene will start learning your style from scratch.", [
                  { text: "Cancel", style: "cancel" },
                  { text: "Forget all", style: "destructive", onPress: () => remove.mutate(undefined) },
                ])
              }
              className="mt-8 items-center py-2"
            >
              <Text className="text-xs font-sans-semibold text-forest/45 underline">Forget everything</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
