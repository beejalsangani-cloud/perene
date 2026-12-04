import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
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
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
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
import { compressForUpload } from "~/lib/wardrobe";
import { ApiError } from "~/lib/api";
import { setPendingCapture } from "~/lib/pendingCapture";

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

// Support card under a safety reply. Fixed resources, reviewed wording.
function SupportCard({ kind }: { kind: "crisis" | "eating" }) {
  const actions =
    kind === "eating"
      ? [
          { label: "Call 1 (866) 662-1235", icon: "call" as const, url: "tel:18666621235" },
          { label: "Call or text 988", icon: "chatbubble-ellipses" as const, url: "tel:988" },
        ]
      : [
          { label: "Call 988", icon: "call" as const, url: "tel:988" },
          { label: "Text 988", icon: "chatbubble-ellipses" as const, url: "sms:988" },
          { label: "Outside the US", icon: "globe-outline" as const, url: "https://findahelpline.com" },
        ];
  return (
    <View className="mr-10 gap-2 rounded-3xl bg-cream px-4 py-4">
      <Text className="text-xs font-sans-semibold uppercase tracking-[1.5px] text-forest/60">
        {kind === "eating" ? "Support is available" : "You're not alone — free, 24/7, confidential"}
      </Text>
      {actions.map((a) => (
        <Pressable
          key={a.label}
          onPress={() => Linking.openURL(a.url)}
          className="flex-row items-center gap-3 rounded-2xl bg-forest px-4 py-3 active:opacity-90"
          accessibilityRole="button"
        >
          <Ionicons name={a.icon} size={18} color="#C4E552" />
          <Text className="text-sm font-sans-semibold text-cream">{a.label}</Text>
        </Pressable>
      ))}
      {kind === "crisis" ? (
        <Text className="mt-1 text-xs font-sans text-forest/60">In immediate danger? Call 911.</Text>
      ) : null}
    </View>
  );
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

      {m.safety === "crisis" || m.safety === "eating" ? <SupportCard kind={m.safety} /> : null}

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
  const router = useRouter();
  return (
    <View className="ml-12 items-end gap-1.5 self-end">
      {m.imageUrl ? (
        <Image
          source={{ uri: m.imageUrl }}
          style={{ width: 180, height: 220, borderRadius: 20 }}
          contentFit="cover"
          transition={150}
        />
      ) : null}
      <View className={`rounded-3xl rounded-tr-md bg-lime px-4 py-3 ${m.pending ? "opacity-80" : ""}`}>
        <Text className="text-[15px] leading-snug font-sans-medium text-forest">{m.content}</Text>
      </View>
      {m.localUri && !m.pending ? (
        <Pressable
          onPress={() => {
            setPendingCapture({ mode: "create", uri: m.localUri! });
            router.push("/confirm-item");
          }}
          hitSlop={6}
          className="flex-row items-center gap-1 rounded-full border border-cream/25 px-3 py-1"
        >
          <Ionicons name="add" size={13} color="#F5F1E8" />
          <Text className="text-xs font-sans-medium text-cream">Bought it? Add to closet</Text>
        </Pressable>
      ) : null}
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

// Customer-facing wording for a failed send. Server messages for expected
// cases (daily limit, empty message) are already written for customers.
function friendlyError(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 400 || e.status === 429) return e.message;
    if (e.status === 401) return "Your session expired. Log out and back in, then try again.";
    return "Perene couldn't answer just now. Your message is still there. Tap send to try again.";
  }
  return "Looks like you're offline. Check your connection, then tap send to try again.";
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
  const [attachment, setAttachment] = useState<{ uri: string; width?: number } | null>(null);
  const [preparing, setPreparing] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const sentPrompt = useRef(false);

  const messages = convo.data ?? [];
  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
  const chips = !send.isPending && lastAssistant ? lastAssistant.chips ?? [] : [];
  const name = firstName(user?.user_metadata, profile?.first_name, user?.email);

  const busy = send.isPending || preparing;
  const canSend = (!!draft.trim() || !!attachment) && !busy;

  async function submit(text: string, withPhoto = true) {
    const t = text.trim();
    const photo = withPhoto ? attachment : null;
    if ((!t && !photo) || busy) return;
    tap();
    let image = null;
    if (photo) {
      try {
        setPreparing(true);
        const c = await compressForUpload(photo.uri, photo.width);
        image = { ...c, uri: photo.uri };
      } catch {
        Alert.alert("Perene", "Couldn't read that photo. Try another one.");
        return;
      } finally {
        setPreparing(false);
      }
    }
    setDraft("");
    setAttachment(null);
    send.mutate(
      { text: t, image },
      {
        onError: (e) => {
          // Never lose what they typed: put the message (and photo) back.
          setDraft((cur) => (cur.trim() ? cur : t));
          if (photo) setAttachment((cur) => cur ?? photo);
          Alert.alert("Perene", friendlyError(e));
        },
      }
    );
  }

  async function takePhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Camera access", "Allow camera access in Settings to snap a piece for Perene.");
      return;
    }
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.8 });
    if (!r.canceled && r.assets[0]) setAttachment({ uri: r.assets[0].uri, width: r.assets[0].width });
  }

  async function pickPhoto() {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1 });
    if (!r.canceled && r.assets[0]) setAttachment({ uri: r.assets[0].uri, width: r.assets[0].width });
  }

  function addPhoto() {
    Alert.alert("Show Perene a piece", "She'll tell you what it goes with in your closet.", [
      { text: "Take photo", onPress: takePhoto },
      { text: "Choose from library", onPress: pickPhoto },
      { text: "Cancel", style: "cancel" },
    ]);
  }

  // Quick start from Home: send once the conversation has loaded.
  useEffect(() => {
    if (params.prompt && !sentPrompt.current && convo.isSuccess) {
      sentPrompt.current = true;
      submit(QUICK_PROMPTS[params.prompt] ?? params.prompt, false);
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
            <Text className="text-xs font-sans-semibold text-cream">Perene · AI stylist</Text>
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
                I&apos;ll style you from your own closet. Shopping? Tap + and show me a piece.
              </Text>
              <Text className="mt-4 text-center text-[11px] font-sans text-cream/40">
                Perene is an AI and can make mistakes. Not a substitute for professional advice.
              </Text>
              <View className="mt-6 flex-row flex-wrap justify-center gap-2">
                {QUICK_STARTS.map((q) => (
                  <Chip key={q} label={q} onPress={() => submit(QUICK_PROMPTS[q], false)} />
                ))}
              </View>
            </View>
          ) : (
            messages.map((m) =>
              m.role === "user" ? <UserBubble key={m.id} m={m} /> : <AssistantBubble key={m.id} m={m} />
            )
          )}

          {busy ? (
            <View
              style={{ backgroundColor: LEAF }}
              className="flex-row items-center gap-2 self-start rounded-3xl rounded-tl-md px-4 py-3"
            >
              <ActivityIndicator size="small" color="#C4E552" />
              <Text className="text-sm font-sans text-cream/70">
                {preparing ? "Looking at your photo…" : "Perene is styling you…"}
              </Text>
            </View>
          ) : null}

          {chips.length ? (
            <View className="flex-row flex-wrap gap-2">
              {chips.map((c) => (
                <Chip key={c} label={c} onPress={() => submit(c, false)} />
              ))}
            </View>
          ) : null}
        </ScrollView>

        {/* Input */}
        <View className="px-4 pb-2 pt-1">
          {attachment ? (
            <View className="mb-2 flex-row items-center gap-3">
              <View>
                <Image
                  source={{ uri: attachment.uri }}
                  style={{ width: 56, height: 56, borderRadius: 14 }}
                  contentFit="cover"
                />
                <Pressable
                  onPress={() => setAttachment(null)}
                  hitSlop={8}
                  className="absolute -right-2 -top-2 h-6 w-6 items-center justify-center rounded-full bg-cream"
                  accessibilityLabel="Remove photo"
                >
                  <Ionicons name="close" size={14} color="#2A3D2E" />
                </Pressable>
              </View>
              <Text className="flex-1 text-xs font-sans text-cream/60">
                Ask anything, or just send — Perene will show what it goes with.
              </Text>
            </View>
          ) : null}
          <View className="flex-row items-end gap-2 rounded-[28px] border border-cream/15 bg-cream/10 py-1.5 pl-1.5 pr-1.5">
            <Pressable
              onPress={addPhoto}
              disabled={busy}
              className="h-10 w-10 items-center justify-center rounded-full bg-cream/10"
              accessibilityLabel="Add a photo"
            >
              <Ionicons name="add" size={22} color="#F5F1E8" />
            </Pressable>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={attachment ? "What goes with this?" : "Tell Perene what you're dressing for"}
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
              disabled={!canSend}
              className={`h-10 w-10 items-center justify-center rounded-full ${canSend ? "bg-lime" : "bg-cream/15"}`}
              accessibilityLabel="Send"
            >
              <Ionicons name="arrow-up" size={20} color={canSend ? "#2A3D2E" : "rgba(245,241,232,0.5)"} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
