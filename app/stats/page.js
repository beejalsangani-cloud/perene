// Private dashboard: sign-ups, subscribers, money in, costs, profit.
// Protected by a password in proxy.js (STATS_PASSWORD in Vercel).
import { getStats } from "@/lib/stats";

export const dynamic = "force-dynamic";
export const metadata = { title: "Perene stats", robots: { index: false, follow: false } };

const usd = (n) =>
  (n < 0 ? "−" : "") +
  "$" +
  Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (n) => Number(n ?? 0).toLocaleString("en-US");

function Card({ label, value, sub, tone = "default" }) {
  const toneClass =
    tone === "good" ? "text-[#3B6D11]" : tone === "bad" ? "text-[#A32D2D]" : "text-[#2A3D2E]";
  return (
    <div className="rounded-2xl bg-white border border-[#2A3D2E]/10 p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#2A3D2E]/50">{label}</p>
      <p className={`mt-2 text-3xl font-bold ${toneClass}`} style={{ fontFamily: "var(--font-playfair)" }}>
        {value}
      </p>
      {sub ? <p className="mt-1 text-xs text-[#2A3D2E]/50">{sub}</p> : null}
    </div>
  );
}

function Section({ title, note, children }) {
  return (
    <section className="mt-10">
      <div className="flex items-baseline justify-between gap-4 mb-3">
        <h2 className="text-xl font-bold text-[#2A3D2E]" style={{ fontFamily: "var(--font-playfair)" }}>{title}</h2>
        {note ? <p className="text-xs text-[#2A3D2E]/45 text-right">{note}</p> : null}
      </div>
      {children}
    </section>
  );
}

function Row({ name, note, amount, strong }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 py-2.5 border-b border-[#2A3D2E]/8 ${strong ? "font-semibold" : ""}`}>
      <div>
        <span className="text-sm text-[#2A3D2E]">{name}</span>
        {note ? <span className="ml-2 text-xs text-[#2A3D2E]/45">{note}</span> : null}
      </div>
      <span className="text-sm tabular-nums text-[#2A3D2E]">{amount}</span>
    </div>
  );
}

export default async function StatsPage() {
  const s = await getStats();
  const { signups, rc, money } = s;
  const pending = (what) => `Not connected yet · add ${what} in Vercel`;

  return (
    <main className="min-h-screen bg-[#F5F1E8] px-5 py-10 md:px-10" style={{ fontFamily: "var(--font-inter)" }}>
      <div className="mx-auto max-w-5xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#C9A87C]">Private</p>
        <h1 className="text-4xl font-bold text-[#2A3D2E]" style={{ fontFamily: "var(--font-playfair)" }}>
          Perene at a glance
        </h1>
        <p className="mt-1 text-sm text-[#2A3D2E]/50">
          Updated {new Date(s.generatedAt).toLocaleString("en-US", { timeZone: "America/Los_Angeles", dateStyle: "medium", timeStyle: "short" })} PT · refresh the page for the latest
        </p>

        {/* ── Bottom line ─────────────────────────────────────────── */}
        <Section title="Bottom line" note="Last 28 days of revenue vs. this month's costs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Card label="Money in" value={usd(money.revenue)} sub="What customers paid (last 28 days)" />
            <Card label={`Apple's cut (${Math.round(money.appleRate * 100)}%)`} value={usd(money.appleFee)} sub="Taken before Apple pays you" />
            <Card label="Costs" value={usd(money.totalCosts)} sub="Monthly running costs, incl. Claude" />
            <Card
              label="Profit"
              value={usd(money.profit)}
              tone={money.profit >= 0 ? "good" : "bad"}
              sub={`Break-even ≈ ${num(money.breakEvenSubs)} monthly subscribers`}
            />
          </div>
        </Section>

        {/* ── People ──────────────────────────────────────────────── */}
        <Section title="People" note="App sign-ups are live. Apple download counts run 1–2 days behind in App Store Connect.">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Card label="Sign-ups today" value={signups.ok ? num(signups.today) : "—"} />
            <Card label="Last 7 days" value={signups.ok ? num(signups.last7) : "—"} />
            <Card label="Since launch (Dec 3)" value={signups.ok ? num(signups.sinceLaunch) : "—"} />
            <Card
              label="All accounts"
              value={signups.ok ? num(signups.total) : "—"}
              sub={signups.ok ? `Excludes ${num(signups.testAccounts)} test accounts` : "Couldn't load"}
            />
          </div>
        </Section>

        {/* ── Subscriptions ───────────────────────────────────────── */}
        <Section title="Subscriptions" note={rc.ok ? "From RevenueCat" : pending("REVENUECAT_SECRET_KEY and REVENUECAT_PROJECT_ID")}>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Card label="Free trials now" value={rc.ok ? num(rc.activeTrials) : "—"} />
            <Card label="Paying subscribers" value={rc.ok ? num(rc.activeSubscriptions) : "—"} sub="Monthly + annual" />
            <Card label="Monthly recurring revenue" value={rc.ok ? usd(rc.mrr) : "—"} sub="Annual plans counted as 1/12 per month" />
            <Card label="New app users (28 days)" value={rc.ok ? num(rc.newCustomers28) : "—"} sub="People who opened the app" />
          </div>
        </Section>

        {/* ── Costs ───────────────────────────────────────────────── */}
        <Section title="Monthly costs" note="Edit amounts in lib/costs.js when a plan changes">
          <div className="rounded-2xl bg-white border border-[#2A3D2E]/10 px-5 py-2">
            {s.fixedCosts.map((c) => (
              <Row key={c.name} name={c.name} note={c.note} amount={usd(c.monthly)} />
            ))}
            <Row
              name="Claude AI (chat, outfits, tagging)"
              note={s.claude.ok ? "Live, month to date" : "Estimate · add ANTHROPIC_ADMIN_KEY for the live figure"}
              amount={usd(money.claudeCost)}
            />
            <Row name="Total" amount={usd(money.totalCosts)} strong />
          </div>
        </Section>

        {/* ── Math ────────────────────────────────────────────────── */}
        <Section title="How the profit is worked out">
          <div className="rounded-2xl bg-white border border-[#2A3D2E]/10 px-5 py-2">
            <Row name="Money in (last 28 days)" amount={usd(money.revenue)} />
            <Row name={`− Apple's cut (${Math.round(money.appleRate * 100)}%)`} amount={usd(-money.appleFee)} />
            <Row name="= What Apple pays you" amount={usd(money.proceeds)} />
            <Row name="− Monthly costs" amount={usd(-money.totalCosts)} />
            <Row name="= Profit" amount={usd(money.profit)} strong />
          </div>
          <p className="mt-3 text-xs text-[#2A3D2E]/45">
            Before income tax. Apple's cut drops to 15% once the Small Business Program is approved.
          </p>
        </Section>
      </div>
    </main>
  );
}
