"use client";

/**
 * RefreshOverlay — full-screen animation shown while a Refresh (A-B / C / D)
 * clears the 7 rooms. Spinning conic sweep around the duck, live progress bar
 * ("Clearing room N of 7"), then a springy check mark when finished.
 */

import DuckLogo from "@/components/DuckLogo";

interface RefreshOverlayProps {
  /** How many rooms have been cleared so far. */
  cleared: number;
  total: number;
  /** true = finished (check state, fading out). */
  done: boolean;
}

export default function RefreshOverlay({ cleared, total, done }: RefreshOverlayProps) {
  const pct = Math.round((cleared / Math.max(1, total)) * 100);
  const shown = Math.min(total, Math.max(1, cleared));

  return (
    <div
      className={`fixed inset-0 z-[70] flex items-center justify-center px-6 ${
        done ? "overlay-out" : "overlay-in"
      }`}
      role="status"
      aria-live="polite"
    >
      <div className="absolute inset-0 bg-[#F7F3EA]/80 backdrop-blur-md" />

      <div className="relative w-full max-w-[300px] rounded-[28px] bg-[#FFFDF8] border border-[#EAE1D1] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_30px_60px_-30px_rgba(90,70,40,0.55)] px-6 py-7 text-center">
        {/* Duck with spinning sweep ring, or the success check */}
        <div className="relative mx-auto w-[112px] h-[112px] flex items-center justify-center">
          {!done && (
            <div
              className="sweep-ring absolute inset-0 rounded-full"
              style={{
                background:
                  "conic-gradient(from 0deg, rgba(201,162,75,0) 0deg, rgba(201,162,75,0) 30deg, #C9A24B 190deg, #7A8A3F 320deg, rgba(122,138,63,0) 360deg)",
                WebkitMask: "radial-gradient(farthest-side, transparent calc(100% - 7px), #000 calc(100% - 6px))",
                mask: "radial-gradient(farthest-side, transparent calc(100% - 7px), #000 calc(100% - 6px))",
              }}
            />
          )}

          {done ? (
            <div className="pop-in w-[72px] h-[72px] rounded-full bg-[#E3EBCB] border border-[#C4D3A0] flex items-center justify-center shadow-[0_8px_18px_-10px_rgba(74,93,40,0.6)]">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M5 12.5l4.2 4.2L19 7"
                  stroke="#4A5D28"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          ) : (
            <div className="duck-bob">
              <DuckLogo size={80} />
            </div>
          )}
        </div>

        <h3 className="mt-4 font-display text-[23px] font-bold leading-none tracking-tight text-brand-800">
          {done ? "All set!" : "Refreshing…"}
        </h3>

        {done ? (
          <p className="mt-2 text-[13px] text-[#7C7263]">
            {total} rooms cleared &amp; renamed
          </p>
        ) : (
          <>
            <p className="mt-2 text-[13px] font-medium text-[#8A8174]">
              {cleared === 0
                ? "Getting ready…"
                : `Clearing room ${shown} of ${total}`}
            </p>
            <div className="mt-4 h-1.5 rounded-full bg-[#EFE7D4] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#7A8A3F] via-[#C9A24B] to-[#E07A18] transition-[width] duration-300 ease-out"
                style={{ width: `${cleared === 0 ? 6 : Math.max(8, pct)}%` }}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
