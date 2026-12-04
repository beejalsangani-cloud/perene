// Style-quiz definition shared by the onboarding quiz (app/onboarding.tsx) and
// the Profile editor, so both always ask the same questions and save the same
// shape to user_profiles via /api/profile.
import type { StyleProfile } from "@perene/shared";
import type { ProfileAnswers } from "~/hooks/useUpdateProfile";

// ── Field config — ported from the web quiz STEPS (apps/web/app/quiz/page.js).
// Order leads with the brand-prominent fields (style, occasions, palette).
export type FieldKind = "single" | "multi" | "palette";
export interface FieldDef {
  id: keyof ProfileAnswers;
  /** Short label used on the Profile screen. */
  title: string;
  /** Full question used in the onboarding quiz. */
  question: string;
  kind: FieldKind;
  /** Default options (women's set, and the base for everyone). */
  options: readonly string[];
  /** Replacement options for men, or for people who chose not to say /
   *  non-binary ("neutral"). Fields without these ask the same of everyone. */
  optionsFor?: { man?: readonly string[]; neutral?: readonly string[] };
  hint: string;
}

export const FIELDS: readonly FieldDef[] = [
  // Asked first: the style, body-type and other options below adapt to it.
  {
    id: "gender",
    title: "How you identify",
    question: "How do you identify?",
    kind: "single",
    options: ["Woman", "Man", "Non-binary", "Prefer not to say"],
    hint: "Personalizes your recommendations.",
  },
  {
    id: "style_descriptors",
    title: "My style",
    question: "Which words describe your style?",
    kind: "multi",
    options: ["Classic", "Edgy", "Romantic", "Minimalist", "Bohemian", "Sporty", "Glamorous", "Casual"],
    optionsFor: {
      man: ["Classic", "Minimalist", "Smart casual", "Streetwear", "Rugged", "Preppy", "Sporty", "Casual"],
      neutral: ["Classic", "Minimalist", "Smart casual", "Streetwear", "Edgy", "Bohemian", "Sporty", "Casual"],
    },
    hint: "Pick the words that sound like you.",
  },
  {
    id: "typical_events",
    title: "I dress for",
    question: "What do you usually dress for?",
    kind: "multi",
    options: ["Work", "Date nights", "Weekend brunches", "Parties", "Travel", "Workouts", "Errands"],
    optionsFor: {
      man: ["Work", "Date nights", "Weekends out", "Parties", "Travel", "Workouts", "Errands"],
      neutral: ["Work", "Date nights", "Weekends out", "Parties", "Travel", "Workouts", "Errands"],
    },
    hint: "What do you typically dress for?",
  },
  {
    id: "color_preferences",
    title: "My palette",
    question: "Which colors do you gravitate toward?",
    kind: "palette",
    options: ["Neutrals", "Pastels", "Earth tones", "Bold colors", "Black & white", "Pink", "Green", "Blue", "Other"],
    hint: "Colors you gravitate toward.",
  },
  {
    id: "lifestyle",
    title: "Lifestyle",
    question: "What's your day-to-day like?",
    kind: "multi",
    options: ["Office worker", "Creative professional", "Stay-at-home", "Student", "Entrepreneur", "Retired", "Other"],
    hint: "What's your day-to-day like?",
  },
  {
    id: "body_type",
    title: "Body type",
    question: "What's your body type?",
    kind: "single",
    options: ["Petite", "Tall", "Athletic", "Curvy", "Plus-size", "Straight / Rectangle"],
    optionsFor: {
      man: ["Slim", "Average", "Athletic", "Broad", "Shorter", "Tall", "Big & tall"],
      neutral: ["Slim", "Average", "Athletic", "Curvy", "Shorter", "Tall", "Plus-size"],
    },
    hint: "Optional — helps tailor fit.",
  },
  {
    id: "age_range",
    title: "Age range",
    question: "What's your age range?",
    kind: "single",
    options: ["18–24", "25–34", "35–44", "45–54", "55+"],
    hint: "We'll match styles to your life stage.",
  },
  {
    id: "budget_range",
    title: "Budget per item",
    question: "What do you usually spend per item?",
    kind: "single",
    options: ["Under $50", "$50–$150", "$150–$300", "$300+"],
    hint: "Tunes shopping suggestions to your price point.",
  },
] as const;

type GenderGroup = "woman" | "man" | "neutral";

export function genderGroup(gender: string | null | undefined): GenderGroup {
  // Skipped the question → neutral options, rather than assuming women's.
  if (!gender) return "neutral";
  if (gender === "Man") return "man";
  if (gender === "Woman") return "woman";
  return "neutral";
}

/** The options to show for a field, given the answer to "How do you identify?".
 *  Skipping the gender question gets the neutral set. */
export function optionsFor(field: FieldDef, gender: string | null | undefined): readonly string[] {
  const group = genderGroup(gender);
  if (group === "man" && field.optionsFor?.man) return field.optionsFor.man;
  if (group === "neutral" && field.optionsFor?.neutral) return field.optionsFor.neutral;
  return field.options;
}

/** After gender changes, drop answers that aren't offered for the new gender
 *  (e.g. "Petite" once someone picks Man). */
function pruneForGender(answers: ProfileAnswers): ProfileAnswers {
  const next = { ...answers };
  for (const f of FIELDS) {
    if (f.id === "gender" || !f.optionsFor) continue;
    const allowed = new Set(optionsFor(f, next.gender));
    const v = next[f.id];
    if (Array.isArray(v)) {
      (next as Record<string, unknown>)[f.id] = v.filter((x) => allowed.has(x));
    } else if (v && !allowed.has(v as string)) {
      (next as Record<string, unknown>)[f.id] = null;
    }
  }
  return next;
}

export const EMPTY: ProfileAnswers = {
  gender: null,
  age_range: null,
  body_type: null,
  style_descriptors: [],
  lifestyle: [],
  typical_events: [],
  budget_range: null,
  color_preferences: [],
};

export function fromProfile(p: StyleProfile | null | undefined): ProfileAnswers {
  // Prune answers that don't fit the saved gender (e.g. an old "Petite" on a
  // man's profile) so the editor shows, and saves, only valid choices.
  return pruneForGender({
    gender: p?.gender ?? null,
    age_range: p?.age_range ?? null,
    body_type: p?.body_type ?? null,
    style_descriptors: p?.style_descriptors ?? [],
    lifestyle: p?.lifestyle ?? [],
    typical_events: p?.typical_events ?? [],
    budget_range: p?.budget_range ?? null,
    color_preferences: p?.color_preferences ?? [],
  });
}

// Toggle one option: single-choice fields switch (tapping the current choice
// clears it); multi-choice fields add or remove the option.
export function toggleAnswer(prev: ProfileAnswers, field: FieldDef, value: string): ProfileAnswers {
  if (field.kind === "single") {
    const next = { ...prev, [field.id]: prev[field.id] === value ? null : value };
    return field.id === "gender" ? pruneForGender(next) : next;
  }
  const list = (prev[field.id] as string[]) ?? [];
  const next = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
  return { ...prev, [field.id]: next };
}

// The quiz counts as done once a style is picked — the onboarding quiz requires
// it, and it's the field outfit generation leans on most.
export function isProfileComplete(p: StyleProfile | null | undefined): boolean {
  return (p?.style_descriptors?.length ?? 0) > 0;
}
