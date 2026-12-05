import { useState } from "react";
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "~/lib/supabase";
import { AI_CONSENT_VERSION } from "~/lib/aiConsent";

// Consent before any personal data reaches a third-party AI service
// (App Store guideline 5.1.2(i)): says WHAT is sent, WHO receives it, and asks
// for explicit permission. Shown once, right after sign-in, before the
// paywall, the style quiz, or any AI feature. The answer is stored on the
// account (auth user_metadata.ai_consent_at), so it follows the customer
// across devices.


const SHARED = [
  "Photos of clothing you add to your closet",
  "Your style quiz answers (style, colors, lifestyle, budget)",
  "Occasions you plan outfits for, and the outfits you save or wear",
  "Messages and photos you share with Perene, and what she remembers about your style",
];

const RECIPIENTS = [
  { name: "Anthropic (Claude AI)", purpose: "describes your clothes, creates your outfits, and powers Perene's chat" },
];

function Row({ icon, children }: { icon: keyof typeof Ionicons.glyphMap; children: React.ReactNode }) {
  return (
    <View className="flex-row gap-3">
      <Ionicons name={icon} size={18} color="#073B25" style={{ marginTop: 1 }} />
      <Text className="flex-1 text-sm leading-relaxed font-sans text-forest/80">{children}</Text>
    </View>
  );
}

export default function AiConsentScreen() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [declined, setDeclined] = useState(false);

  async function agree() {
    setSaving(true);
    const { error } = await supabase.auth.updateUser({
      data: { ai_consent_at: new Date().toISOString(), ai_consent_version: AI_CONSENT_VERSION },
    });
    setSaving(false);
    if (error) {
      Alert.alert("Couldn't save", "Please check your connection and try again.");
      return;
    }
    router.replace("/(tabs)");
  }

  if (declined) {
    return (
      <SafeAreaView className="flex-1 bg-cream" edges={["top", "bottom"]}>
        <View className="flex-1 justify-center px-8">
          <Text className="font-display text-3xl leading-tight text-forest">No problem.</Text>
          <Text className="mt-3 text-sm leading-relaxed font-sans text-forest/70">
            Perene&apos;s styling is powered by AI, so we can&apos;t style your closet without your
            permission. You can change your mind any time.
          </Text>
          <Pressable
            onPress={() => setDeclined(false)}
            className="mt-8 items-center rounded-xl bg-lime py-3.5 active:opacity-80"
          >
            <Text className="text-sm font-sans-bold text-forest">Review again</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/(tabs)/profile")}
            className="mt-3 items-center rounded-xl border-2 border-forest/15 py-3.5 active:opacity-80"
          >
            <Text className="text-sm font-sans-semibold text-forest">Account settings</Text>
          </Pressable>
          <Pressable onPress={() => supabase.auth.signOut()} className="mt-5 items-center py-2">
            <Text className="text-xs font-sans-semibold text-forest/50 underline">Sign out</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-cream" edges={["top", "bottom"]}>
      <ScrollView contentContainerClassName="px-7 pb-8 pt-8">
        <Text className="text-xs font-sans-semibold uppercase tracking-[3px] text-gold">Before we start</Text>
        <Text className="mt-2 font-display text-3xl leading-tight text-forest">
          Perene uses AI to style you
        </Text>
        <Text className="mt-3 text-sm leading-relaxed font-sans text-forest/70">
          To build outfits from your closet, Perene sends some of your information to trusted AI
          services. Here&apos;s exactly what, and to whom.
        </Text>

        <Text className="mt-7 text-xs font-sans-semibold uppercase tracking-wider text-forest/60">
          What we send
        </Text>
        <View className="mt-3 gap-2.5">
          {SHARED.map((s) => (
            <Row key={s} icon="checkmark-circle-outline">
              {s}
            </Row>
          ))}
        </View>

        <Text className="mt-7 text-xs font-sans-semibold uppercase tracking-wider text-forest/60">
          Who receives it
        </Text>
        <View className="mt-3 gap-2.5">
          {RECIPIENTS.map((r) => (
            <Row key={r.name} icon="business-outline">
              <Text className="font-sans-semibold text-forest">{r.name}</Text> — {r.purpose}
            </Row>
          ))}
        </View>

        <View className="mt-7 gap-2.5 rounded-2xl bg-white px-4 py-4">
          <Row icon="phone-portrait-outline">
            Backgrounds are removed from closet photos right on your iPhone.
          </Row>
          <Row icon="lock-closed-outline">
            We only send what&apos;s needed for each request. We never sell your data, and we don&apos;t
            share it for advertising.
          </Row>
          <Row icon="trash-outline">
            You can delete your account and data any time in Profile.
          </Row>
        </View>

        <Pressable onPress={() => Linking.openURL("https://myperene.com/privacy")} className="mt-5">
          <Text className="text-sm font-sans-semibold text-forest underline">Read our Privacy Policy</Text>
        </Pressable>
      </ScrollView>

      <View className="gap-3 px-7 pb-4 pt-2">
        <Pressable
          onPress={agree}
          disabled={saving}
          className="items-center rounded-xl bg-lime py-4 active:opacity-80"
          accessibilityLabel="Agree and continue"
        >
          {saving ? (
            <ActivityIndicator color="#073B25" />
          ) : (
            <Text className="text-sm font-sans-bold text-forest">Agree & continue</Text>
          )}
        </Pressable>
        <Pressable onPress={() => setDeclined(true)} className="items-center py-2">
          <Text className="text-sm font-sans-semibold text-forest/60">Not now</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
