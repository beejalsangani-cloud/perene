import { useEffect, useRef, useState } from "react";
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
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "~/context/AuthContext";
import { useProfile } from "~/hooks/useProfile";
import {
  useClearConversation,
  usePereneConversation,
  usePereneOutfits,
  useSendToPerene,
  type PereneMessage,
} from "~/hooks/usePerene";
import { PereneAvatar } from "~/components/perene/PereneAvatar";
import { OutfitCard, OUTFIT_CARD_WIDTH } from "~/components/perene/OutfitCard";
import { tap } from "~/lib/haptics";
import { QUICK_PROMPTS, QUICK_STARTS } from "~/lib/perene";

// Perene, the stylist. A chat on forest green: short replies with a bold lead
// line, outfit cards from the customer's own closet, quick follow-up chips.
// Opened from Home (optionally with ?prompt= to send a quick-start message)
// and from the Perene button on every tab.

const LEAF = "rgba(245,241,232,0.08)"; // Perene's reply card on forest green

function firstName(meta?: Record<string, unknown>, stored?: string | null, email?: string | null) {
  if (stored?.trim()) return stored.trim();
  if (typeof meta?.first_name === "string" && meta.first_name.trim()) return meta.first_name.trim();
  const p = email?.split("@")[0]?.replace(/[._\-+]/g, " ").split(" ")[0];
  return p ? p.charAt(0).toUpperCase() + p.slice(1) : "there";
}

function AssistantBubble({ m }: { m: PereneMessage }) {
  const outfits = usePereneOutfits(m.outfit_ids ?? []);
  const [lead, ...rest] = m.content.split("\n").filter((l) => l.trim());
  const body = rest.join(" ");

  return (
    <View className="gap-3">
      <View style={{ backgroundColor: LEAF }} className="mr-10 rounded-3xl rounded-tl-md px-4 py-3">
        <Text className="text-[15px] leading-snug font-sans-bold text-cream">{lead}</Text>
        {body ? (
          <Text className="mt-1 text-[15px] leading-snug font-sans text-cream/80">{body}</Text>
        ) : null}
        {m.remembered?.map((f) => (
          <Text key={f} className="mt-2 text-xs font-sans-medium text-lime">
            ✓ Noted: {f}
          </Text>
        ))}
      </View>

      {m.outfit_ids?.length ? (
        outfits.isLoading ? (
          <View className="h-24 items-center justify-center">
            <ActivityIndicator color="#C4E552" />
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={OUTFIT_CARD_WIDTH + 12}
            decelerationRate="fast"
            contentContainerClassName="gap-3 pr-6"
            className="-mr-5"
          >
            {(outfits.data ?? []).map((o, i) => (
              <OutfitCard key={o.outfit.id} data={o} index={i} />
            ))}
          </ScrollView>
        )
      ) : null}
    </View>
  );
}

function UserBubble({ m }: { m: PereneMessage }) {
  return (
    <View className={`ml-12 self-end rounded-3xl rounded-tr-md bg-lime px-4 py-3 ${m.pending ? "opacity-80" : ""}`}>
      <Text className="text-[15px] leading-snug font-sans-medium text-forest">{m.content}</Text>
    </View>
  );
}

function Chip({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      className="rounded-full border border-cream/25 px-4 py-2 active:bg-cream/10"
    >
      <Text className="text-sm font-sans-medium text-cream">{label}</Text>
    </Pressable>
  );
}

export default function PereneScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ prompt?: string }>();
  const { user } = useAuth();
  const { data: profile } = useProfile();
  const convo = usePereneConversation();
  const send = useSendToPerene();
  const clear = useClearConversation();
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<ScrollView>(null);
  const sentPrompt = useRef(false);

  const messages = convo.data ?? [];
  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
  const chips = !send.isPending && lastAssistant ? lastAssistant.chips ?? [] : [];
  const name = firstName(user?.user_metadata, profile?.first_name, user?.email);

  function submit(text: string) {
    const t = text.trim();
    if (!t || send.isPending) return;
    tap();
    setDraft("");
    send.mutate(t, {
      onError: (e) => Alert.alert("Perene", e instanceof Error ? e.message : "Something went wrong."),
    });
  }

  // Quick start from Home: send once the conversation has loaded.
  useEffect(() => {
    if (params.prompt && !sentPrompt.current && convo.isSuccess) {
      sentPrompt.current = true;
      submit(QUICK_PROMPTS[params.prompt] ?? params.prompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.prompt, convo.isSuccess]);

  useEffect(() => {
    const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(t);
  }, [messages.length, send.isPending]);

  function openMenu() {
    Alert.alert("Perene", undefined, [
      { text: "What Perene knows about you", onPress: () => router.push("/perene-memory") },
      {
        text: "Clear conversation",
        style: "destructive",
        onPress: () =>
          Alert.alert("Clear conversation?", "Perene keeps what she's learned about your style.", [
            { text: "Cancel", style: "cancel" },
            { text: "Clear", style: "destructive", onPress: () => clear.mutate() },
          ]),
      },
      { text: "Cancel", style: "cancel" },
    ]);
  }

  return (
    <SafeAreaView className="flex-1 bg-forest" edges={["top", "bottom"]}>
      {/* Header */}
      <View className="flex-row items-center justify-between px-4 pb-2 pt-1">
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
          hitSlop={10}
          className="h-10 w-10 items-center justify-center rounded-full bg-cream/10"
          accessibilityLabel="Close"
        >
          <Ionicons name="chevron-down" size={22} color="#F5F1E8" />
        </Pressable>
        <View className="items-center">
          <PereneAvatar size={44} />
          <View className="-mt-2 rounded-full bg-cream/15 px-3 py-0.5">
            <Text className="text-xs font-sans-semibold text-cream">Perene</Text>
          </View>
        </View>
        <Pressable
          onPress={openMenu}
          hitSlop={10}
          className="h-10 w-10 items-center justify-center rounded-full bg-cream/10"
          accessibilityLabel="Perene menu"
        >
          <Ionicons name="ellipsis-horizontal" size={20} color="#F5F1E8" />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          ref={scrollRef}
          className="flex-1"
          contentContainerClassName="flex-grow gap-4 px-5 pb-4 pt-2"
          keyboardShouldPersistTaps="handled"
        >
          {convo.isLoading ? (
            <View className="flex-1 items-center justify-center">
              <ActivityIndicator color="#C4E552" />
            </View>
          ) : messages.length === 0 && !send.isPending ? (
            <View className="flex-1 items-center justify-center px-4">
              <PereneAvatar size={88} />
              <Text className="mt-5 text-center font-display text-3xl leading-tight text-cream">
                Hi {name}, what are you dressing for?
              </Text>
              <Text className="mt-2 text-center text-sm font-sans text-cream/60">
                I&apos;ll style you from your own closet.
              </Text>
              <View className="mt-6 flex-row flex-wrap justify-center gap-2">
                {QUICK_STARTS.map((q) => (
                  <Chip key={q} label={q} onPress={() => submit(QUICK_PROMPTS[q])} />
                ))}
              </View>
            </View>
          ) : (
            messages.map((m) =>
              m.role === "user" ? <UserBubble key={m.id} m={m} /> : <AssistantBubble key={m.id} m={m} />
            )
          )}

          {send.isPending ? (
            <View
              style={{ backgroundColor: LEAF }}
              className="flex-row items-center gap-2 self-start rounded-3xl rounded-tl-md px-4 py-3"
            >
              <ActivityIndicator size="small" color="#C4E552" />
              <Text className="text-sm font-sans text-cream/70">Perene is styling you…</Text>
            </View>
          ) : null}

          {chips.length ? (
            <View className="flex-row flex-wrap gap-2">
              {chips.map((c) => (
                <Chip key={c} label={c} onPress={() => submit(c)} />
              ))}
            </View>
          ) : null}
        </ScrollView>

        {/* Input */}
        <View className="px-4 pb-2 pt-1">
          <View className="flex-row items-end gap-2 rounded-[28px] border border-cream/15 bg-cream/10 py-1.5 pl-5 pr-1.5">
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Tell Perene what you're dressing for"
              placeholderTextColor="rgba(245,241,232,0.45)"
              multiline
              maxLength={1000}
              className="max-h-28 flex-1 py-2.5 text-[15px] font-sans text-cream"
              onSubmitEditing={() => submit(draft)}
              blurOnSubmit={false}
              returnKeyType="send"
            />
            <Pressable
              onPress={() => submit(draft)}
              disabled={!draft.trim() || send.isPending}
              className={`h-10 w-10 items-center justify-center rounded-full ${
                draft.trim() && !send.isPending ? "bg-lime" : "bg-cream/15"
              }`}
              accessibilityLabel="Send"
            >
              <Ionicons
                name="arrow-up"
                size={20}
                color={draft.trim() && !send.isPending ? "#2A3D2E" : "rgba(245,241,232,0.5)"}
              />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
