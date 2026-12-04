// Perene's running costs, for the private /stats dashboard.
// Edit amounts here when a plan changes. All figures are USD per month;
// yearly or multi-year charges are spread evenly across months.

export const APPLE_COMMISSION = {
  // 30% by default; 15% once the App Store Small Business Program is approved
  // (applied Dec 3, 2026). Flip `smallBusinessApproved` when Apple confirms.
  smallBusinessApproved: false,
  standard: 0.3,
  smallBusiness: 0.15,
};

export function appleRate() {
  return APPLE_COMMISSION.smallBusinessApproved ? APPLE_COMMISSION.smallBusiness : APPLE_COMMISSION.standard;
}

export const FIXED_COSTS = [
  { name: "Vercel Pro (website + server)", monthly: 20 },
  { name: "Claude subscription (building Perene)", monthly: 100, note: "Your own Claude plan, separate from app usage" },
  { name: "Supabase (database + logins)", monthly: 0, note: "Free plan · $25/mo once upgraded to Pro" },
  { name: "Apple Developer Program", monthly: 99 / 12, note: "$99 a year" },
  { name: "Google Workspace (info@myperene.com)", monthly: 7, note: "Check your Google invoice and update" },
  { name: "myperene.com domain (GoDaddy)", monthly: 97.44 / 36, note: "$97.44 for 3 years" },
  { name: "Mailchimp", monthly: 0, note: "Free up to 250 contacts" },
  { name: "RevenueCat", monthly: 0, note: "Free until $2,500/mo in revenue" },
  { name: "Unsplash, Apple Weather, OpenStreetMap", monthly: 0 },
];

// Claude (Anthropic) is usage-based. If ANTHROPIC_ADMIN_KEY is set, the live
// month-to-date figure from Anthropic is used instead of this estimate.
export const CLAUDE_MONTHLY_ESTIMATE = 5; // Console showed ~$1–3/month pre-launch (Dec 2026); raise as usage grows
