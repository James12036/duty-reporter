"use client";

import { FormEvent, useEffect, useState } from "react";
import DuckLogo from "@/components/DuckLogo";
import { installTapRipple } from "@/lib/tap-ripple";

/**
 * Access-code gate. Session is a long-lived HttpOnly cookie —
 * idle / backgrounding the phone does not require re-entry.
 */
export default function PinGate({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<"checking" | "locked" | "open">("checking");
  const [pin, setPin] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Tap ripple on the login button too
  useEffect(() => installTapRipple(), []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/session", { credentials: "same-origin", cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setStatus(data && data.ok ? "open" : "locked");
      })
      .catch(() => {
        if (!cancelled) setStatus("locked");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setStatus("open");
        setPin("");
        setPassword("");
      } else if (res.status === 429) {
        setError(data.error || "Too many attempts. Try again later.");
      } else {
        setError("Invalid access code or password.");
        setPin("");
        setPassword("");
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (status === "checking") {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-[#A79D8D]">Loading…</div>
      </div>
    );
  }

  if (status === "locked") {
    return (
      <div className="flex flex-col min-h-screen max-w-2xl mx-auto w-full">
        <div className="h-[3px] bg-gradient-to-r from-brand-800 via-brand-600 to-[#C7A254]" />
        <div className="flex-1 flex items-center justify-center px-6 py-10">
          <form
            onSubmit={onSubmit}
            className="w-full max-w-sm bg-[#FFFDF8] rounded-[28px] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_24px_50px_-30px_rgba(90,70,40,0.5),0_2px_8px_-4px_rgba(90,70,40,0.12)] border border-[#EAE1D1] px-5 py-7"
          >
            <div className="flex flex-col items-center text-center mb-6">
              <div className="w-28 h-28 rounded-full bg-[#F8F2E3] border border-[#EFE5D0] flex items-center justify-center shadow-[inset_0_2px_6px_rgba(120,95,50,0.08)]">
                <DuckLogo size={92} />
              </div>
              <div className="mt-3 flex items-center gap-2">
                <h1 className="font-display text-[24px] font-bold leading-none tracking-tight text-brand-800">
                  Report Duck
                </h1>
                <span className="rounded-full bg-[#EFE7D4] border border-[#E2D7BE] px-1.5 py-[3px] text-[10px] font-semibold leading-none tracking-wide text-[#8A7A5C]">
                  2.1.4
                </span>
              </div>
              <div className="flex items-center gap-2 mt-2">
                <span className="inline-block w-5 h-[2px] bg-gold rounded-full" />
                <p className="text-xs text-[#91887C]">Enter access code and password</p>
              </div>
            </div>

            <label htmlFor="access-code" className="sr-only">
              Access code
            </label>
            <input
              id="access-code"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              autoFocus
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              placeholder="Access code"
              className="w-full px-4 py-3.5 rounded-2xl border border-[#E6DCC6] bg-[#FBF7EE] text-base tracking-widest
                         shadow-[inset_0_1px_2px_rgba(110,90,50,0.05)] transition-colors
                         focus:bg-[#FFFDFA] focus:outline-none focus:ring-2 focus:ring-brand-500/70 focus:border-brand-300"
            />

            <label htmlFor="access-password" className="sr-only">
              Password
            </label>
            <input
              id="access-password"
              type="password"
              autoComplete="off"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="mt-3 w-full px-4 py-3.5 rounded-2xl border border-[#E6DCC6] bg-[#FBF7EE] text-base
                         shadow-[inset_0_1px_2px_rgba(110,90,50,0.05)] transition-colors
                         focus:bg-[#FFFDFA] focus:outline-none focus:ring-2 focus:ring-brand-500/70 focus:border-brand-300"
            />

            {error ? (
              <p className="mt-2 text-sm text-red-600">{error}</p>
            ) : null}

            <button
              type="submit"
              disabled={busy || pin.length < 4 || password.length < 1}
              className="mt-5 w-full py-3.5 rounded-2xl text-sm font-semibold tracking-wide text-white
                         relative overflow-hidden
                         bg-brand-700 hover:bg-brand-800 active:scale-[0.98] transition-all
                         shadow-[0_10px_20px_-12px_rgba(30,58,95,0.7)]
                         disabled:opacity-50 disabled:active:scale-100
                         focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              {busy ? "Checking…" : "Enter"}
            </button>

            <p className="mt-4 text-center text-[10px] uppercase tracking-[0.18em] text-[#B7AC99]">
              Internal duty reporting
            </p>
          </form>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
