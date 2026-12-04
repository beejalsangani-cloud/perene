import { useState } from "react";
import {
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
import { Link } from "expo-router";
import { supabase } from "~/lib/supabase";
import { apiPost } from "~/lib/api";
import { Ionicons } from "@expo/vector-icons";
import { BrandWordmark } from "~/components/BrandWordmark";
import { suggestEmail } from "~/lib/emailTypos";

// Email/password signup with an optional marketing opt-in (→ Mailchimp, tag App).
export default function SignupScreen() {
  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  // Marketing opt-in: unticked by default (consent must be a choice).
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const suggestion = emailTouched ? suggestEmail(email) : null;

  // Email confirmation is off, so a mistyped address would lock the customer
  // out of password resets. Catch typos ("gmial.com") and have them confirm
  // the address before the account is created.
  function confirmThenSubmit() {
    setError("");
    const typed = email.trim();
    if (!typed || !password) {
      setError("Enter your email and a password.");
      return;
    }
    const fix = suggestEmail(typed);
    if (fix) {
      Alert.alert("Did you mean…", fix, [
        { text: "Edit", style: "cancel" },
        { text: `Keep ${typed.split("@")[1]}`, onPress: () => createAccount(typed) },
        {
          text: "Yes, use this",
          onPress: () => {
            setEmail(fix);
            createAccount(fix);
          },
        },
      ]);
      return;
    }
    Alert.alert(
      "Is your email right?",
      `${typed}\n\nWe'll use it if you ever need to reset your password.`,
      [
        { text: "Edit", style: "cancel" },
        { text: "Yes, create account", onPress: () => createAccount(typed) },
      ]
    );
  }

  async function createAccount(address: string) {
    setError("");
    setLoading(true);
    const { data, error: authError } = await supabase.auth.signUp({
      email: address,
      password,
      options: { data: { first_name: firstName.trim() } },
    });
    setLoading(false);
    if (authError) {
      setError(
        /already registered|already exists/i.test(authError.message)
          ? "There's already a Perene account with this email. Log in instead, or use Forgot password on the log-in screen."
          : authError.message
      );
      return;
    }
    // Ticked "styling tips and updates" → add to the Mailchimp list (tag App).
    // Best-effort: never blocks or fails account creation.
    if (marketingOptIn && data.session) {
      apiPost("/api/marketing/subscribe", {}).catch((err) =>
        console.error("[signup] marketing opt-in failed:", err)
      );
    }
    // When email confirmation is on, there's no session yet — tell the user to
    // check their inbox. When it's off, the AuthProvider redirects automatically.
    if (!data.session) setDone(true);
  }

  if (done) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-cream px-8">
        <Text className="font-display text-3xl text-forest">Check your inbox</Text>
        <Text className="mt-3 text-center text-sm font-sans text-forest/60">
          We sent a confirmation link to {email.trim()}. Tap it, then come back
          and log in.
        </Text>
        <Link href="/(auth)/login" className="mt-8 text-sm font-sans-semibold text-forest underline">
          Back to login
        </Link>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-cream">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerClassName="flex-grow justify-center px-6 py-12"
          keyboardShouldPersistTaps="handled"
        >
          <BrandWordmark height={46} />

          <Text className="mt-10 text-xs font-sans-semibold uppercase tracking-[3px] text-gold">
            Create account
          </Text>
          <Text className="mt-2 font-display text-3xl text-forest">
            Start your closet
          </Text>

          <View className="mt-8 gap-4">
            <View>
              <Text className="mb-1.5 text-xs font-sans-semibold uppercase tracking-wider text-forest/70">
                First name
              </Text>
              <TextInput
                value={firstName}
                onChangeText={setFirstName}
                placeholder="Beejal"
                placeholderTextColor="rgba(42,61,46,0.3)"
                className="rounded-xl border-2 border-forest/15 bg-white px-4 py-3 text-sm text-forest"
              />
            </View>
            <View>
              <Text className="mb-1.5 text-xs font-sans-semibold uppercase tracking-wider text-forest/70">
                Email
              </Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                onBlur={() => setEmailTouched(true)}
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                placeholder="you@example.com"
                placeholderTextColor="rgba(42,61,46,0.3)"
                className="rounded-xl border-2 border-forest/15 bg-white px-4 py-3 text-sm text-forest"
              />
              {suggestion ? (
                <Pressable onPress={() => setEmail(suggestion)} hitSlop={6} className="mt-2">
                  <Text className="text-xs font-sans text-forest/70">
                    Did you mean{" "}
                    <Text className="font-sans-semibold text-forest underline">{suggestion}</Text>?
                  </Text>
                </Pressable>
              ) : null}
            </View>
            <View>
              <Text className="mb-1.5 text-xs font-sans-semibold uppercase tracking-wider text-forest/70">
                Password
              </Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete="password-new"
                placeholder="At least 6 characters"
                placeholderTextColor="rgba(42,61,46,0.3)"
                className="rounded-xl border-2 border-forest/15 bg-white px-4 py-3 text-sm text-forest"
              />
            </View>

            <Pressable
              onPress={() => setMarketingOptIn((v) => !v)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: marketingOptIn }}
              className="flex-row items-center gap-3 py-1"
              hitSlop={6}
            >
              <View
                className={`h-5 w-5 items-center justify-center rounded-md border-2 ${
                  marketingOptIn ? "border-forest bg-forest" : "border-forest/30 bg-white"
                }`}
              >
                {marketingOptIn ? <Ionicons name="checkmark" size={13} color="#F5F1E8" /> : null}
              </View>
              <Text className="flex-1 text-sm font-sans text-forest/75">
                Send me styling tips and updates from Perene{" "}
                <Text className="text-forest/40">(optional)</Text>
              </Text>
            </Pressable>

            {error ? (
              <View className="flex-row items-center gap-2 rounded-xl border border-forest/15 bg-white px-4 py-3">
                <Text className="text-sm">⚠</Text>
                <Text className="flex-1 text-sm font-sans-medium text-forest">
                  {error}
                </Text>
              </View>
            ) : null}

            <Pressable
              onPress={confirmThenSubmit}
              disabled={loading}
              className="mt-2 items-center rounded-xl bg-lime py-4 active:opacity-80 disabled:opacity-60"
            >
              <Text className="text-sm font-sans-bold tracking-wide text-forest">
                {loading ? "Creating…" : "Sign Up  →"}
              </Text>
            </Pressable>
          </View>

          <View className="mt-6 flex-row justify-center">
            <Text className="text-sm font-sans text-forest/60">
              Already have an account?{" "}
            </Text>
            <Link href="/(auth)/login" className="text-sm font-sans-semibold text-forest underline">
              Log in
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
