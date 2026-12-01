// What the AI consent screen covers. Bump the version whenever the app starts
// sending a NEW kind of personal data to an AI provider, so every customer is
// asked again (App Store guideline 5.1.2(i)).
export const AI_CONSENT_VERSION = "2026-12-01-perene-chat";

export function hasCurrentAiConsent(meta: Record<string, unknown> | undefined | null): boolean {
  return !!meta?.ai_consent_at && meta?.ai_consent_version === AI_CONSENT_VERSION;
}
