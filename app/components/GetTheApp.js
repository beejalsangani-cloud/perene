"use client";

// The site's single call to action. Before release: an email "notify me" form
// (Mailchimp, via /api/waitlist). After release: an App Store button.

import { useId, useState } from "react";
import {
  APP_STORE_LIVE,
  APP_STORE_URL,
  INSTAGRAM_HANDLE,
  INSTAGRAM_URL,
  LAUNCH_LABEL,
  WAITLIST_PERK,
} from "@/lib/site";

function AppleGlyph({ className }) {
  return (
    <svg viewBox="0 0 384 512" aria-hidden className={className} fill="currentColor">
      <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/>
    </svg>
  );
}

function InstagramGlyph({ className }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export default function GetTheApp({ onDark = false, compact = false }) {
  const inputId = useId();
  const [email, setEmail] = useState("");
  const [state, setState] = useState({ status: "idle", message: "" });

  if (APP_STORE_LIVE) {
    return (
      <div style={{ fontFamily: "var(--font-inter)" }}>
        <a
          href={APP_STORE_URL}
          className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-[#C4E552] text-[#2A3D2E] font-bold text-base hover:bg-[#d4f562] active:scale-95 transition-all shadow-sm"
        >
          <AppleGlyph className="w-5 h-5" />
          Download on the App Store
        </a>
        {!compact && (
          <p className={`mt-3 text-sm ${onDark ? "text-white/60" : "text-[#2A3D2E]/40"}`}>
            For iPhone · Free 7-day trial
          </p>
        )}
      </div>
    );
  }

  async function submit(e) {
    e.preventDefault();
    setState({ status: "loading", message: "" });
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Something went wrong — please try again.");
      setState({ status: "done", message: "You're on the list. We'll email you the day Perene lands on the App Store." });
      setEmail("");
    } catch (err) {
      setState({ status: "error", message: err.message });
    }
  }

  const sub = onDark ? "text-white/70" : "text-[#2A3D2E]/50";

  if (state.status === "done") {
    return (
      <div style={{ fontFamily: "var(--font-inter)" }}>
        <p className={`text-base font-medium ${onDark ? "text-white" : "text-[#2A3D2E]"}`}>
          ✦ {state.message}
        </p>
        <a
          href={INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#2A3D2E] text-[#F5F1E8] font-semibold text-sm hover:bg-[#1f2e22] transition-colors"
        >
          <InstagramGlyph className="w-4 h-4" />
          Follow {INSTAGRAM_HANDLE} for a first look
        </a>
      </div>
    );
  }

  return (
    <div style={{ fontFamily: "var(--font-inter)" }}>
      <form onSubmit={submit} className="flex flex-col sm:flex-row gap-2 max-w-md">
        <label htmlFor={inputId} className="sr-only">Email address</label>
        <input
          id={inputId}
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@email.com"
          className="flex-1 px-5 py-3.5 rounded-full bg-white text-[#2A3D2E] placeholder-[#2A3D2E]/35 text-base border border-[#2A3D2E]/10 focus:outline-none focus:ring-2 focus:ring-[#C4E552]"
        />
        <button
          type="submit"
          disabled={state.status === "loading"}
          className="px-7 py-3.5 rounded-full bg-[#C4E552] text-[#2A3D2E] font-bold text-base hover:bg-[#d4f562] active:scale-95 disabled:opacity-60 transition-all shadow-sm whitespace-nowrap"
        >
          {state.status === "loading" ? "Adding…" : "Notify me"}
        </button>
      </form>
      <p className={`mt-3 text-sm ${state.status === "error" ? "text-red-400" : sub}`}>
        {state.status === "error"
          ? state.message
          : <>{LAUNCH_LABEL} on the App Store. <strong className="font-semibold">{WAITLIST_PERK}</strong></>}
      </p>
    </div>
  );
}
