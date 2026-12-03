"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Wordmark from "@/app/components/Wordmark";
import { SUPPORT_EMAIL } from "@/lib/site";

// Browser-side twin of decodeAddress in lib/unsubscribe.js (no Node Buffer here).
function decodeAddress(u) {
  try {
    const b64 = u.replace(/-/g, "+").replace(/_/g, "/");
    return decodeURIComponent(escape(atob(b64 + "===".slice((b64.length + 3) % 4)))).toLowerCase();
  } catch {
    return "";
  }
}

function UnsubscribeInner() {
  const params = useSearchParams();
  const u = params.get("u") ?? "";
  const t = params.get("t") ?? "";
  const e = decodeAddress(u);
  const [state, setState] = useState({ status: "idle", message: "" });

  async function unsubscribe() {
    setState({ status: "loading", message: "" });
    try {
      const res = await fetch("/api/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ u, t }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      setState({ status: "done", message: "" });
    } catch (err) {
      setState({ status: "error", message: err.message });
    }
  }

  const button =
    "w-full px-6 py-3.5 rounded-full bg-[#2A3D2E] text-[#F5F1E8] font-semibold text-base hover:bg-[#1f2e22] disabled:opacity-60 transition-colors";

  return (
    <main className="min-h-screen bg-[#F5F1E8] flex items-center justify-center px-6" style={{ fontFamily: "var(--font-inter)" }}>
      <div className="w-full max-w-md text-center">
        <Link href="/" className="inline-block mb-10 text-3xl text-[#2A3D2E]">
          <Wordmark />
        </Link>

        {state.status === "done" ? (
          <>
            <h1 className="text-3xl font-bold text-[#2A3D2E] mb-3" style={{ fontFamily: "var(--font-playfair)" }}>
              You&rsquo;re unsubscribed
            </h1>
            <p className="text-[#2A3D2E]/65">
              You won&rsquo;t get any more emails from Perene. Changed your mind? Join again any time on{" "}
              <Link href="/" className="underline">myperene.com</Link>.
            </p>
          </>
        ) : (
          <>
            <h1 className="text-3xl font-bold text-[#2A3D2E] mb-3" style={{ fontFamily: "var(--font-playfair)" }}>
              Unsubscribe from Perene emails?
            </h1>
            {e && <p className="text-[#2A3D2E]/65 mb-8 break-all">{e}</p>}
            <button type="button" onClick={unsubscribe} disabled={!e || !t || state.status === "loading"} className={button}>
              {state.status === "loading" ? "Unsubscribing…" : "Unsubscribe"}
            </button>
            {(state.status === "error" || !e || !t) && (
              <p className="mt-4 text-sm text-red-700">
                {state.message || "This link is incomplete."} You can also email{" "}
                <a href={`mailto:${SUPPORT_EMAIL}?subject=Unsubscribe`} className="underline">{SUPPORT_EMAIL}</a>.
              </p>
            )}
          </>
        )}
      </div>
    </main>
  );
}

export default function UnsubscribePage() {
  return (
    <Suspense fallback={null}>
      <UnsubscribeInner />
    </Suspense>
  );
}
