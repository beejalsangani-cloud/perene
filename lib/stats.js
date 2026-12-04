// Data for the private /stats dashboard. Server-only. Every source is
// optional: a missing key shows "not connected" instead of breaking the page.

import { supabaseAdmin } from "@/lib/supabase-admin";
import { FIXED_COSTS, CLAUDE_MONTHLY_ESTIMATE, appleRate } from "@/lib/costs";

// Test and review accounts — not real customers.
const TEST_EMAIL = /@myperene\.com$|\+sandbox|\+review|\+test/i;

const DAY = 24 * 60 * 60 * 1000;

export async function getSignups() {
  try {
    const users = [];
    for (let page = 1; page <= 50; page++) {
      const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      users.push(...data.users);
      if (data.users.length < 1000) break;
    }
    const real = users.filter((u) => u.email && !TEST_EMAIL.test(u.email));
    const now = Date.now();
    const since = (ms) => real.filter((u) => now - new Date(u.created_at).getTime() <= ms).length;
    const launch = new Date("2026-12-03T00:00:00-08:00").getTime();
    return {
      ok: true,
      total: real.length,
      today: since(DAY),
      last7: since(7 * DAY),
      last30: since(30 * DAY),
      sinceLaunch: real.filter((u) => new Date(u.created_at).getTime() >= launch).length,
      testAccounts: users.length - real.length,
    };
  } catch (err) {
    console.error("[stats] sign-ups:", err?.message ?? err);
    return { ok: false };
  }
}

// RevenueCat overview: active trials, active subscriptions, MRR, revenue
// (last 28 days), new customers, active customers.
export async function getRevenueCat() {
  const key = process.env.REVENUECAT_SECRET_KEY;
  // Accept the id from the dashboard URL ("32f7cf9e") or the API form ("proj32f7cf9e").
  const rawProject = (process.env.REVENUECAT_PROJECT_ID ?? "").trim();
  const project = rawProject && !rawProject.startsWith("proj") ? `proj${rawProject}` : rawProject;
  if (!key || !project) return { ok: false, reason: "not connected" };
  try {
    const res = await fetch(`https://api.revenuecat.com/v2/projects/${project}/metrics/overview`, {
      headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) {
      console.error("[stats] RevenueCat", res.status, await res.text().catch(() => ""));
      return { ok: false, reason: `RevenueCat error ${res.status}` };
    }
    const data = await res.json();
    const m = Object.fromEntries((data.metrics ?? []).map((x) => [x.id, x.value]));
    return {
      ok: true,
      activeTrials: m.active_trials ?? 0,
      activeSubscriptions: m.active_subscriptions ?? 0,
      mrr: m.mrr ?? 0,
      revenue28: m.revenue ?? 0,
      newCustomers28: m.new_customers ?? 0,
      activeCustomers28: m.active_users ?? m.active_customers ?? 0,
    };
  } catch (err) {
    console.error("[stats] RevenueCat:", err?.message ?? err);
    return { ok: false, reason: "RevenueCat unreachable" };
  }
}

// Claude spend this month, from Anthropic's cost report (Admin API key).
export async function getClaudeCost() {
  const key = process.env.ANTHROPIC_ADMIN_KEY;
  if (!key) return { ok: false, estimate: CLAUDE_MONTHLY_ESTIMATE };
  try {
    const start = new Date();
    start.setUTCDate(1);
    start.setUTCHours(0, 0, 0, 0);
    let total = 0;
    let page = null;
    for (let i = 0; i < 10; i++) {
      const url = new URL("https://api.anthropic.com/v1/organizations/cost_report");
      url.searchParams.set("starting_at", start.toISOString());
      url.searchParams.set("bucket_width", "1d");
      if (page) url.searchParams.set("page", page);
      const res = await fetch(url, {
        headers: { "x-api-key": key, "anthropic-version": "2023-06-01" },
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`Anthropic ${res.status}`);
      const data = await res.json();
      for (const bucket of data.data ?? []) {
        for (const r of bucket.results ?? []) total += Number(r.amount ?? 0);
      }
      if (!data.has_more) break;
      page = data.next_page;
    }
    // Amounts are reported in cents.
    return { ok: true, monthToDate: total / 100 };
  } catch (err) {
    console.error("[stats] Anthropic cost:", err?.message ?? err);
    return { ok: false, estimate: CLAUDE_MONTHLY_ESTIMATE };
  }
}

export async function getStats() {
  const [signups, rc, claude] = await Promise.all([getSignups(), getRevenueCat(), getClaudeCost()]);

  const claudeCost = claude.ok ? claude.monthToDate : claude.estimate;
  const fixed = FIXED_COSTS.reduce((s, c) => s + c.monthly, 0);
  const revenue = rc.ok ? rc.revenue28 : 0;
  const rate = appleRate();
  const appleFee = revenue * rate;
  const totalCosts = fixed + claudeCost;

  return {
    generatedAt: new Date().toISOString(),
    signups,
    rc,
    claude: { ...claude, cost: claudeCost },
    money: {
      revenue,
      appleRate: rate,
      appleFee,
      proceeds: revenue - appleFee,
      fixed,
      claudeCost,
      totalCosts,
      profit: revenue - appleFee - totalCosts,
      breakEvenSubs: Math.ceil(totalCosts / (6.99 * (1 - rate))),
    },
    fixedCosts: FIXED_COSTS,
  };
}
