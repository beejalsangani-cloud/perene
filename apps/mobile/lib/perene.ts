// Quick starts for Perene, shared by Home and the chat screen.
export const QUICK_STARTS = ["Work", "Date night", "Weekend", "An event"] as const;

export const QUICK_PROMPTS: Record<string, string> = {
  Work: "Style me for work today.",
  "Date night": "I have a date night coming up.",
  Weekend: "Something relaxed for the weekend.",
  "An event": "I have an event coming up.",
};
