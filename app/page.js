import Navbar from "./components/Navbar";
import Wordmark from "./components/Wordmark";
import Link from "next/link";
import GetTheApp from "./components/GetTheApp";
import { INSTAGRAM_URL } from "@/lib/site";

// ── Hero ─────────────────────────────────────────────────────────────────────
function Hero() {
  return (
    <section className="relative min-h-screen flex items-center pt-20 pb-10 px-6 md:px-12 overflow-hidden">
      {/* Background image */}
      <div
        aria-hidden
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/hero.jpg')" }}
      />

      {/* Gradient overlay: forest green 27% on left → 4% on right */}
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(to right, rgba(42,61,46,0.27) 0%, rgba(42,61,46,0.04) 100%)",
        }}
      />

      {/* Content — pinned left */}
      <div className="relative max-w-6xl mx-auto w-full">
        <div className="max-w-xl">
          {/* Eyebrow */}
          <div
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[#C9A87C]/60 text-[#C9A87C] text-sm font-medium mb-6"
            style={{ fontFamily: "var(--font-inter)" }}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#C4E552] inline-block" />
            Launching December 2026 · iPhone
          </div>

          <h1
            className="font-bold text-white leading-[1.08] tracking-tight mb-5"
            style={{
              fontFamily: "var(--font-playfair)",
              fontSize: "clamp(40px, 4.5vw, 56px)",
              textShadow:
                "3px 3px 6px rgba(0,0,0,0.5), 1px 1px 2px rgba(0,0,0,0.4)",
            }}
          >
            Meet Your Personal Stylist,
            <br />
            <span className="text-[#C4E552]">
              <Wordmark italic />
            </span>
          </h1>

          <p
            className="text-white/90 max-w-lg leading-relaxed mb-8"
            style={{
              fontFamily: "var(--font-inter)",
              fontSize: "clamp(16px, 1.3vw, 19px)",
              textShadow:
                "3px 3px 6px rgba(0,0,0,0.5), 1px 1px 2px rgba(0,0,0,0.4)",
            }}
          >
            Stop standing in front of your closet wondering what to wear. Perene
            learns your style, knows your wardrobe, and curates the perfect look
            for every dinner, brunch, meeting, and moment.
          </p>

          <div className="relative">
            <GetTheApp onDark />
          </div>

        </div>
      </div>
    </section>
  );
}

// ── The closet problem ──────────────────────────────────────────────────────
function ClosetProblem() {
  const stats = [
    { figure: "8 in 10", label: "wear the same few pieces on repeat", note: 1 },
    { figure: "Half",    label: "of what we own goes unworn",          note: 2 },
    { figure: "17 min",  label: "a day deciding what to wear",         note: 3 },
  ];

  return (
    <section id="the-problem" className="py-24 md:py-32 px-6 md:px-12 bg-[#F5F1E8]">
      <div className="max-w-5xl mx-auto text-center">
        <p
          className="text-[#C9A87C] text-sm font-medium tracking-widest uppercase mb-4"
          style={{ fontFamily: "var(--font-inter)" }}
        >
          The Closet Problem
        </p>
        <h2
          className="text-4xl md:text-5xl font-bold text-[#2A3D2E] leading-tight mb-16"
          style={{ fontFamily: "var(--font-playfair)" }}
        >
          A full closet.
          <br />
          <span className="italic text-[#C9A87C]">Nothing to wear.</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-6 mb-14">
          {stats.map((s) => (
            <div key={s.figure}>
              <p
                className="text-6xl md:text-7xl font-bold text-[#2A3D2E] leading-none mb-3"
                style={{ fontFamily: "var(--font-playfair)" }}
              >
                {s.figure}
                <sup className="text-base align-super text-[#C9A87C] ml-0.5" style={{ fontFamily: "var(--font-inter)" }}>
                  {s.note}
                </sup>
              </p>
              <p className="text-[#2A3D2E]/65 text-lg" style={{ fontFamily: "var(--font-inter)" }}>
                {s.label}
              </p>
            </div>
          ))}
        </div>

        <p
          className="text-2xl md:text-3xl italic text-[#2A3D2E] max-w-2xl mx-auto leading-snug"
          style={{ fontFamily: "var(--font-playfair)" }}
        >
          You don&apos;t need more clothes. You need to see what you already have.
        </p>

        <p
          className="mt-12 text-xs text-[#2A3D2E]/40 max-w-3xl mx-auto leading-relaxed"
          style={{ fontFamily: "var(--font-inter)" }}
        >
          Sources: 1. Survey of 2,000 UK adults, 2022. 2. Movinga study of 18,000 households
          in 20 countries, 2018. 3. Marks &amp; Spencer survey of 2,000 UK adults, 2016.
        </p>
      </div>
    </section>
  );
}

// ── How it works ────────────────────────────────────────────────────────────
function HowItWorks() {
  const steps = [
    {
      title: "Snap your closet",
      body:  "Take a photo of each piece. Perene tags color, fit, and vibe for you.",
    },
    {
      title: "Take the style quiz",
      body:  "A few quick questions about your style and where life takes you.",
    },
    {
      title: "Get dressed",
      body:  "Daily outfits from clothes you already own, styled for your weather and your plans.",
    },
  ];

  return (
    <section id="how-it-works" className="py-24 md:py-32 px-6 md:px-12 bg-[#2A3D2E]">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-16">
          <p
            className="text-[#C9A87C] text-sm font-medium tracking-widest uppercase mb-4"
            style={{ fontFamily: "var(--font-inter)" }}
          >
            How It Works
          </p>
          <h2
            className="text-4xl md:text-5xl font-bold text-[#F5F1E8] leading-tight"
            style={{ fontFamily: "var(--font-playfair)" }}
          >
            Three steps to
            <br />
            <span className="italic text-[#C4E552]">getting dressed.</span>
          </h2>
        </div>

        <ol className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-8">
          {steps.map((step, i) => (
            <li key={step.title} className="text-center md:text-left">
              <span
                className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#C4E552] text-[#2A3D2E] text-lg font-bold mb-5"
                style={{ fontFamily: "var(--font-playfair)" }}
              >
                {i + 1}
              </span>
              <h3
                className="text-2xl font-bold text-[#F5F1E8] mb-3"
                style={{ fontFamily: "var(--font-playfair)" }}
              >
                {step.title}
              </h3>
              <p
                className="text-[#F5F1E8]/65 text-base leading-relaxed"
                style={{ fontFamily: "var(--font-inter)" }}
              >
                {step.body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// ── A peek inside (app screenshots) ─────────────────────────────────────────
function AppPreview() {
  const screens = [
    { src: "/landing/closet.jpg", alt: "Perene app: your closet, every piece photographed and tagged", caption: "Your closet, organized" },
    { src: "/landing/home.jpg",   alt: "Perene app: today's outfit suggestions with the weather",        caption: "Today's looks, ready" },
    { src: "/landing/outfit.jpg", alt: "Perene app: a full outfit styled for dinner with friends",        caption: "A full look for any plan" },
  ];

  return (
    <section id="app-preview" className="py-24 md:py-32 px-6 md:px-12 bg-[#EDE7D6] overflow-hidden">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-14">
          <p
            className="text-[#C9A87C] text-sm font-medium tracking-widest uppercase mb-4"
            style={{ fontFamily: "var(--font-inter)" }}
          >
            A Peek Inside
          </p>
          <h2
            className="text-4xl md:text-5xl font-bold text-[#2A3D2E] leading-tight"
            style={{ fontFamily: "var(--font-playfair)" }}
          >
            Your stylist,
            <br />
            <span className="italic text-[#C9A87C]">in your pocket.</span>
          </h2>
        </div>

        <div className="flex flex-col md:flex-row items-center md:items-end justify-center gap-10 md:gap-8">
          {screens.map((sc, i) => (
            <figure
              key={sc.src}
              className={`flex flex-col items-center ${i === 1 ? "md:-translate-y-8" : ""}`}
            >
              <div className="w-[230px] md:w-[250px] rounded-[2.6rem] bg-[#141414] p-2.5 shadow-2xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={sc.src}
                  alt={sc.alt}
                  loading="lazy"
                  className="w-full rounded-[2.1rem] block"
                />
              </div>
              <figcaption
                className="mt-5 text-[#2A3D2E] text-base font-semibold"
                style={{ fontFamily: "var(--font-inter)" }}
              >
                {sc.caption}
              </figcaption>
            </figure>
          ))}
        </div>

        <div className="mt-16 flex justify-center text-left">
          <GetTheApp />
        </div>
      </div>
    </section>
  );
}

// ── What Perene does ─────────────────────────────────────────────────────────
function WhatPereneDoes() {
  const tiles = [
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" className="w-10 h-10">
          <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      ),
      title: "Your wardrobe, finally organized",
      body:  "Photograph what you own. Perene tags every piece by color, fit, and vibe — so you stop forgetting what's hiding in the back of your closet.",
    },
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" className="w-10 h-10">
          <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M5 3v4M3 5h4M19 17v4M17 19h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      ),
      title: "An outfit for every day, not just every event",
      body:  "Whether it's Tuesday at the office, Saturday brunch, or that rare dinner where it actually matters — Perene styles you using clothes you already own.",
    },
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" className="w-10 h-10">
          <circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="1.5" />
          <path d="m21 21-4.3-4.3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M11 8v6M8 11h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      ),
      title: "Know what you're missing",
      body:  "Notice the gaps. Tailored blazer? White tee that fits right? The pieces that complete what you have, not the generic trends that don't.",
    },
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" className="w-10 h-10">
          <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M3 6h18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M16 10a4 4 0 0 1-8 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      ),
      title: "Shop smarter, not harder",
      body:  "When it's time to buy, Perene picks the specific products — from the right brands at the right prices.",
    },
  ];

  return (
    <section id="features" className="py-24 md:py-32 px-6 md:px-12 bg-[#F5F1E8]">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-16">
          <p
            className="text-[#C9A87C] text-sm font-medium tracking-widest uppercase mb-4"
            style={{ fontFamily: "var(--font-inter)" }}
          >
            What Perene Does
          </p>
          <h2
            className="text-4xl md:text-5xl font-bold text-[#2A3D2E] leading-tight"
            style={{ fontFamily: "var(--font-playfair)" }}
          >
            Everything
            <br />
            <span className="italic">Perene offers.</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {tiles.map((t, i) => (
            <div
              key={i}
              className={`p-8 rounded-2xl border transition-all hover:shadow-lg group ${
                i % 2 === 0
                  ? "bg-white border-[#2A3D2E]/10 hover:border-[#C4E552]/60"
                  : "bg-[#EDE7D6] border-[#2A3D2E]/8 hover:border-[#C9A87C]/60"
              }`}
            >
              <div className="w-14 h-14 rounded-2xl bg-[#2A3D2E]/8 flex items-center justify-center text-[#2A3D2E] mb-5 group-hover:bg-[#C4E552]/20 group-hover:text-[#2A3D2E] transition-all">
                {t.icon}
              </div>
              <h3
                className="text-xl md:text-2xl font-bold text-[#2A3D2E] mb-3 leading-snug"
                style={{ fontFamily: "var(--font-playfair)" }}
              >
                {t.title}
              </h3>
              <p
                className="text-[#2A3D2E]/65 text-base leading-relaxed"
                style={{ fontFamily: "var(--font-inter)" }}
              >
                {t.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Founder note ────────────────────────────────────────────────────────────
function FounderNote() {
  return (
    <section className="py-20 md:py-24 px-6 md:px-12 bg-[#F5F1E8]">
      <figure className="max-w-2xl mx-auto text-center">
        <span className="text-[#C9A87C] text-lg">✦</span>
        <blockquote
          className="mt-6 text-2xl md:text-3xl italic text-[#2A3D2E] leading-snug"
          style={{ fontFamily: "var(--font-playfair)" }}
        >
          &ldquo;I built Perene because I kept standing in front of a full closet
          with nothing to wear. I wanted a stylist who already knew what I owned.&rdquo;
        </blockquote>
        <figcaption
          className="mt-6 text-sm text-[#2A3D2E]/60"
          style={{ fontFamily: "var(--font-inter)" }}
        >
          <span className="font-semibold text-[#2A3D2E]">Beejal Sangani-Ghia</span>, founder of Perene
        </figcaption>
      </figure>
    </section>
  );
}

// ── Sign-up CTA ───────────────────────────────────────────────────────────────
function SignUpCTA() {
  return (
    <section id="get-the-app" className="py-24 md:py-32 px-6 md:px-12 bg-[#EDE7D6]">
      <div className="max-w-2xl mx-auto text-center">
        {/* Ornament */}
        <div className="flex items-center justify-center gap-4 mb-10">
          <div className="w-12 h-px bg-[#C9A87C]/50" />
          <span className="text-[#C9A87C] text-lg">✦</span>
          <div className="w-12 h-px bg-[#C9A87C]/50" />
        </div>

        <p
          className="text-[#C9A87C] text-sm font-medium tracking-widest uppercase mb-4"
          style={{ fontFamily: "var(--font-inter)" }}
        >
          Get Started
        </p>
        <h2
          className="text-4xl md:text-5xl font-bold text-[#2A3D2E] leading-tight mb-6"
          style={{ fontFamily: "var(--font-playfair)" }}
        >
          Be among the first
          <br />
          <span className="italic text-[#C9A87C]">to experience it.</span>
        </h2>
        <p
          className="text-[#2A3D2E]/65 text-lg leading-relaxed mb-10 max-w-lg mx-auto"
          style={{ fontFamily: "var(--font-inter)" }}
        >
          Perene lives on your iPhone. Snap your closet, take the style quiz,
          and get your first looks in minutes.
        </p>

        <div className="flex justify-center text-left">
          <GetTheApp />
        </div>
      </div>
    </section>
  );
}

// ── Footer ────────────────────────────────────────────────────────────────────
function Footer() {
  return (
    <footer className="py-10 px-6 md:px-12 bg-[#2A3D2E]">
      <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        <span className="text-xl text-[#F5F1E8]">
          <Wordmark />
        </span>
        <p
          className="text-[#F5F1E8]/40 text-sm text-center"
          style={{ fontFamily: "var(--font-inter)" }}
        >
          © {new Date().getFullYear()} Perene. All rights reserved.
        </p>
        <div
          className="flex items-center gap-6 text-sm text-[#F5F1E8]/40"
          style={{ fontFamily: "var(--font-inter)" }}
        >
          <Link href="/privacy" className="hover:text-[#F5F1E8]">Privacy</Link>
          <Link href="/terms" className="hover:text-[#F5F1E8]">Terms</Link>
          <Link href="/support" className="hover:text-[#F5F1E8]">Support</Link>
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="hover:text-[#F5F1E8]">Instagram</a>
        </div>
      </div>
    </footer>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function Home() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <ClosetProblem />
        <HowItWorks />
        <AppPreview />
        <WhatPereneDoes />
        <FounderNote />
        <SignUpCTA />
      </main>
      <Footer />
    </>
  );
}
