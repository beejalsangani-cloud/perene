"use client";

// Password-reset links from Supabase land on the Site URL (the homepage) when
// the requested redirect isn't on the allow list. The recovery session rides
// in the URL hash, which only the browser can see, so forward it here.
import { useEffect } from "react";

export default function AuthLinkForwarder() {
  useEffect(() => {
    const { pathname, hash } = window.location;
    if (pathname === "/reset-password" || !hash) return;
    const params = new URLSearchParams(hash.replace(/^#/, ""));
    const isRecovery = params.get("type") === "recovery";
    const isRecoveryError = params.get("error") && /otp|expired|invalid/i.test(params.get("error_description") ?? "");
    if (isRecovery || isRecoveryError) {
      window.location.replace(`/reset-password${hash}`);
    }
  }, []);
  return null;
}
