import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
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
import { supabase } from "~/lib/supabase";
import { BrandWordmark } from "~/components/BrandWordmark";

// Opened by the reset email's link (https://myperene.com/reset-password?
// token_hash=…&type=recovery). With the app installed, iOS opens that link
// here (Universal Link, applinks:myperene.com); without it, the same link
// opens the web reset page, so one email works for everyone.
//
// The token is exchanged for a recovery session, the customer picks a new
// password, and they land straight in the app, already signed in.
const MIN_LENGTH = 8;

type Mode = "verifying" | "form" | "invalid" | "done";

const inputClass = "rounded-xl border-2 border-forest/15 bg-white px-4 py-3 text-sm text-forest";
const labelClass = "mb-1.5 text-xs font-sans-semibold uppercase tracking-wider text-forest/70";

export default function ResetPasswordScreen() {
  const router = useRouter();
  const { token_hash, type } = useLocalSearchParams<{ token_hash?: string; type?: string }>();
  const [mode, setMode] = useState<Mode>("verifying");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const verified = useRef(false);

  useEffect(() => {
    if (verified.current) return;
    verified.current = true;
    if (!token_hash || (type && type !== "recovery")) {
      setMode("invalid");
      return;
    }
    supabase.auth
      .verifyOtp({ type: "recovery", token_hash: String(token_hash) })
      .then(({ error: err }) => setMode(err ? "invalid" : "form"));
  }, [token_hash, type]);

  async function save() {
    setError("");
    if (password.length < MIN_LENGTH) {
      setError(`Use at least ${MIN_LENGTH} characters.`);
      return;
    }
    if (password !== confirm) {
      setError("The two passwords don't match.");
      return;
    }
    setSaving(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (err) {
      setError(/session|expired/i.test(err.message)
        ? "That reset link has expired. Go back and tap Forgot password again."
        : err.message);
      return;
    }
    setMode("done");
  }

  return (
    <SafeAreaView className="flex-1 bg-cream">
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerClassName="flex-grow justify-center px-6 py-12" keyboardShouldPersistTaps="handled">
          <BrandWordmark height={46} />

          {mode === "verifying" ? (
            <View className="mt-12 items-center gap-3">
              <ActivityIndicator color="#2A3D2E" />
              <Text className="text-sm font-sans text-forest/60">Checking your reset link…</Text>
            </View>
          ) : null}

          {mode === "invalid" ? (
            <View className="mt-10">
              <Text className="font-display text-3xl text-forest">This link has expired</Text>
              <Text className="mt-2 text-sm font-sans text-forest/60">
                Reset links work once and expire after an hour. Tap Forgot password on the log-in screen to get a new one.
              </Text>
              <Pressable
                onPress={() => router.replace("/(auth)/login")}
                className="mt-8 items-center rounded-xl bg-lime py-4 active:opacity-80"
              >
                <Text className="text-sm font-sans-bold tracking-wide text-forest">Back to log in  →</Text>
              </Pressable>
            </View>
          ) : null}

          {mode === "form" ? (
            <View className="mt-10">
              <Text className="text-xs font-sans-semibold uppercase tracking-[3px] text-gold">Reset password</Text>
              <Text className="mt-2 font-display text-3xl text-forest">Choose a new password</Text>
              <Text className="mt-2 text-sm font-sans text-forest/60">At least {MIN_LENGTH} characters.</Text>

              <View className="mt-8 gap-4">
                <View>
                  <Text className={labelClass}>New password</Text>
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoComplete="password-new"
                    textContentType="newPassword"
                    placeholder="New password"
                    placeholderTextColor="rgba(42,61,46,0.3)"
                    className={inputClass}
                  />
                </View>
                <View>
                  <Text className={labelClass}>Confirm password</Text>
                  <TextInput
                    value={confirm}
                    onChangeText={setConfirm}
                    secureTextEntry
                    autoComplete="password-new"
                    textContentType="newPassword"
                    placeholder="Type it again"
                    placeholderTextColor="rgba(42,61,46,0.3)"
                    className={inputClass}
                  />
                </View>

                {error ? (
                  <View className="flex-row items-center gap-2 rounded-xl border border-forest/15 bg-white px-4 py-3">
                    <Text className="text-sm">⚠</Text>
                    <Text className="flex-1 text-sm font-sans-medium text-forest">{error}</Text>
                  </View>
                ) : null}

                <Pressable
                  onPress={save}
                  disabled={saving}
                  className="mt-2 items-center rounded-xl bg-lime py-4 active:opacity-80 disabled:opacity-60"
                >
                  <Text className="text-sm font-sans-bold tracking-wide text-forest">
                    {saving ? "Saving…" : "Save new password  →"}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {mode === "done" ? (
            <View className="mt-10">
              <Text className="font-display text-3xl text-forest">Password updated</Text>
              <Text className="mt-2 text-sm font-sans text-forest/60">You&apos;re signed in and ready to go.</Text>
              <Pressable
                onPress={() => router.replace("/(tabs)")}
                className="mt-8 items-center rounded-xl bg-lime py-4 active:opacity-80"
              >
                <Text className="text-sm font-sans-bold tracking-wide text-forest">Open Perene  →</Text>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
