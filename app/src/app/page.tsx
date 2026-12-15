"use client";

/**
 * Report Duck 2.1.4 — Main Page
 *
 * - 7 shared rooms ("room-1" … "room-7"), each its own Yjs room; the room
 *   editor shows text fields (EOS / Overlapping / Others).
 * - Room names are editable by hand (✏️ Rename) and shared with everyone.
 * - Refresh (A-B): clear all rooms, rename, show all 3 boxes.
 *   Refresh (C): clear all rooms, rename (same set), show EOS + Others only.
 *   Refresh (D): clear all rooms, rename (D set), show EOS + Others only.
 * - Admin opens a live, read-only overview of all rooms at once.
 * - 2.1.4: Download lives inside the Admin page; the four main buttons are
 *   equal-width (grid) and always sit on one line on a phone.
 * - Warm ivory palette: #F7F3EA canvas, #FFFDF8 cards.
 */

import { useCallback, useEffect, useState } from "react";
import RoomTabs from "@/components/RoomTabs";
import EditorField from "@/components/EditorField";
import RoomNameBar from "@/components/RoomNameBar";
import AdminView from "@/components/AdminView";
import PinGate from "@/components/PinGate";
import DuckLogo from "@/components/DuckLogo";
import RefreshOverlay from "@/components/RefreshOverlay";
import { installTapRipple } from "@/lib/tap-ripple";
import {
  ROOMS,
  ROOM_IDS,
  ROOM_FIELDS,
  DEFAULT_ROOM_NAMES,
  AB_ROOM_NAMES,
  D_ROOM_NAMES,
  MODE_FIELD_IDS,
} from "@/config/rooms";
import type { RefreshMode } from "@/config/rooms";
import {
  connectRoom,
  disconnectRoom,
  disconnectAll,
  refreshRooms,
  connectMeta,
  writeRefreshTimestamp,
  setRoomName,
  normalizeRefreshMode,
} from "@/lib/yjs";
import type { RoomSession } from "@/lib/yjs";

export default function Home() {
  return (
    <PinGate>
      <DutyApp />
    </PinGate>
  );
}

function DutyApp() {
  const [activeRoom, setActiveRoom] = useState(ROOMS[0].id);
  const [session, setSession] = useState<RoomSession | null>(null);
  const [roomNames, setRoomNames] = useState<string[]>(DEFAULT_ROOM_NAMES);
  const [refreshMode, setRefreshMode] = useState<RefreshMode>("ab");
  const [mounted, setMounted] = useState(false);
  const [busyRefresh, setBusyRefresh] = useState(false);
  const [lastRefreshAt, setLastRefreshAt] = useState<number | null>(null);
  const [showAdmin, setShowAdmin] = useState(false);
  /** Full-screen Refresh animation: cleared count / total / done. */
  const [refreshAnim, setRefreshAnim] = useState<{ cleared: number; total: number; done: boolean } | null>(null);
  /** Direction of the room-switch slide ("right" | "left" | ""). */
  const [slideDir, setSlideDir] = useState<"" | "left" | "right">("");

  // ── Tap ripple on every button (pointerdown, delegated) ───────
  useEffect(() => {
    return installTapRipple();
  }, []);

  // ── Hydration guard (Next.js SSR) ────────────────────────────
  useEffect(() => {
    setMounted(true);
  }, []);

  // ── Shared meta state: last refresh + room names + shift mode ─
  useEffect(() => {
    if (!mounted) return;

    const meta = connectMeta();

    const readNames = () =>
      ROOMS.map((room) => {
        const stored = meta.names.get(room.id);
        return typeof stored === "string" && stored.trim() ? stored : room.defaultName;
      });

    const onRefreshAt = () => {
      const raw = meta.refreshAt.toString().trim();
      const ts = raw ? Number(raw) : NaN;
      setLastRefreshAt(Number.isFinite(ts) && ts > 0 ? ts : null);
    };

    const onNames = () => setRoomNames(readNames());

    const onMode = () => setRefreshMode(normalizeRefreshMode(meta.refreshMode.toString()));

    onRefreshAt();
    meta.refreshAt.observe(onRefreshAt);
    onNames();
    meta.names.observe(onNames);
    onMode();
    meta.refreshMode.observe(onMode);

    return () => {
      meta.refreshAt.unobserve(onRefreshAt);
      meta.names.unobserve(onNames);
      meta.refreshMode.unobserve(onMode);
    };
  }, [mounted]);

  // ── Connect to the active room ────────────────────────────────
  useEffect(() => {
    if (!mounted) return;

    const s = connectRoom(activeRoom);
    setSession(s);

    const unsubscribe = s.onStatus((connected) => {
      setSession((prev) => (prev && prev.roomId === activeRoom ? { ...prev, connected } : prev));
    });

    return () => {
      unsubscribe();
      disconnectRoom(activeRoom);
    };
  }, [activeRoom, mounted]);

  // ── Cleanup all on page unload ───────────────────────────────
  useEffect(() => {
    const handleBeforeUnload = () => disconnectAll();
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  // ── Rename the active room (shared with all users) ────────────
  const handleRename = useCallback(
    (name: string) => {
      setRoomName(activeRoom, name);
      // Optimistic update — the meta observer will confirm shortly
      setRoomNames((prev) => prev.map((n, i) => (ROOMS[i].id === activeRoom ? name : n)));
    },
    [activeRoom]
  );

  // ── Refresh family: confirm → animated clear + rename + set mode ─
  const runRefresh = useCallback(async (names: string[], mode: RefreshMode, message: string) => {
    if (typeof window === "undefined") return;
    if (!window.confirm(message)) return;
    setBusyRefresh(true);
    const startedAt = Date.now();
    setRefreshAnim({ cleared: 0, total: ROOM_IDS.length, done: false });
    try {
      await refreshRooms(ROOM_IDS, [...names], mode, (cleared, total) => {
        setRefreshAnim({ cleared, total, done: false });
      });
      setRoomNames([...names]);
      setRefreshMode(mode);
      const ts = Date.now();
      setLastRefreshAt(ts);
      writeRefreshTimestamp(String(ts)).catch(() => {});
      // Keep the overlay on screen for at least a beat so the animation reads.
      const minMs = 1150;
      const elapsed = Date.now() - startedAt;
      if (elapsed < minMs) await new Promise((r) => setTimeout(r, minMs - elapsed));
      // Show the success state briefly, then fade the overlay out.
      setRefreshAnim({ cleared: ROOM_IDS.length, total: ROOM_IDS.length, done: true });
      await new Promise((r) => setTimeout(r, 950));
    } finally {
      setBusyRefresh(false);
      setRefreshAnim(null);
    }
  }, []);

  // ── Refresh (A-B): clear all rooms, rename to the A-B set (3 boxes)
  const handleRefreshAB = useCallback(
    () =>
      runRefresh(
        AB_ROOM_NAMES,
        "ab",
        `Refresh (A-B)?\n\nThis will clear ALL 7 rooms for everyone, then name the rooms:\n${AB_ROOM_NAMES.join(", ")}.`
      ),
    [runRefresh]
  );

  // ── Refresh (C): same names as A-B, but only EOS + Others
  const handleRefreshC = useCallback(
    () =>
      runRefresh(
        AB_ROOM_NAMES,
        "c",
        `Refresh (C)?\n\nThis will clear ALL 7 rooms for everyone, then name the rooms:\n${AB_ROOM_NAMES.join(", ")}.\n\nThe Overlapping box will be hidden — only EOS and Others are shown — until Refresh (A-B) is used.`
      ),
    [runRefresh]
  );

  // ── Refresh (D): clear all rooms, rename to the D set (EOS + Others)
  const handleRefreshD = useCallback(
    () =>
      runRefresh(
        D_ROOM_NAMES,
        "d",
        `Refresh (D)?\n\nThis will clear ALL 7 rooms for everyone, then name the rooms:\n${D_ROOM_NAMES.join(", ")}.\n\nThe Overlapping box will be hidden — only EOS and Others are shown — until Refresh (A-B) is used.`
      ),
    [runRefresh]
  );

  const activeIndex = Math.max(0, ROOMS.findIndex((r) => r.id === activeRoom));
  const activeName = roomNames[activeIndex] || ROOMS[activeIndex].defaultName;
  const activeSession = session && session.roomId === activeRoom ? session : null;

  // Room tab tap — pick the slide direction (left/right) for the card animation
  const handleSelectRoom = useCallback(
    (id: string) => {
      if (id === activeRoom) return;
      const next = ROOMS.findIndex((r) => r.id === id);
      const cur = ROOMS.findIndex((r) => r.id === activeRoom);
      setSlideDir(next > cur ? "right" : "left");
      setActiveRoom(id);
    },
    [activeRoom]
  );

  // Which boxes to show this shift (2.1.4: C and D modes hide Overlapping)
  const visibleFields = ROOM_FIELDS.filter((f) => MODE_FIELD_IDS[refreshMode].includes(f.id));

  if (!mounted) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#F7F3EA]">
        <div className="text-[#A79D8D]">Loading…</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen max-w-2xl mx-auto w-full">
      {/* Navy top band with a warm gold tip */}
      <div className="h-[3px] bg-gradient-to-r from-brand-800 via-brand-600 to-[#C7A254]" />

      {/* Header */}
      <header className="px-4 pt-4 pb-3 rise-in">
        <div className="flex items-center gap-3">
          <div className="shrink-0 w-[54px] h-[54px] rounded-2xl bg-[#FFFDF8] border border-[#EFE5D0] shadow-[0_6px_14px_-8px_rgba(120,95,50,0.45)] flex items-center justify-center">
            <DuckLogo size={44} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-[26px] leading-none font-bold tracking-tight text-brand-800">
                Report Duck
              </h1>
              <span className="rounded-full bg-[#EFE7D4] border border-[#E2D7BE] px-1.5 py-[3px] text-[10px] font-semibold leading-none tracking-wide text-[#8A7A5C]">
                2.1.4
              </span>
            </div>
            <div className="flex items-center gap-2 mt-1.5">
              <span className="inline-block w-5 h-[2px] bg-gold rounded-full" />
              <p className="text-xs text-[#91887C]">
                {lastRefreshAt
                  ? `Last refresh: ${new Date(lastRefreshAt).toLocaleString("en-GB", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}`
                  : "Not refreshed yet"}
              </p>
            </div>
          </div>
        </div>

        {/* Action buttons — A-B → C → D → Admin (2.1.4: four equal-width buttons,
            always one line on a phone; Download now lives in the Admin page) */}
        <div className="grid grid-cols-4 gap-0.5 mt-3 max-w-[362px]">
          <button
            onClick={handleRefreshAB}
            disabled={busyRefresh}
            className="flex items-center justify-center py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shadow-[0_1px_0_rgba(90,70,40,0.10)] relative overflow-hidden
                       bg-[#E3EBCB] text-[#4A5D28] border border-[#C4D3A0]
                       hover:bg-[#D8E2BB] active:scale-[0.97] transition-all
                       disabled:opacity-50 disabled:active:scale-100
                       focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A9BC80]"
          >
            Refresh (A-B)
          </button>
          <button
            onClick={handleRefreshC}
            disabled={busyRefresh}
            className="flex items-center justify-center py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shadow-[0_1px_0_rgba(90,70,40,0.10)] relative overflow-hidden
                       bg-[#E9E0EF] text-[#5B4370] border border-[#D1C1DC]
                       hover:bg-[#DFD3E8] active:scale-[0.97] transition-all
                       disabled:opacity-50 disabled:active:scale-100
                       focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8A5C9]"
          >
            Refresh (C)
          </button>
          <button
            onClick={handleRefreshD}
            disabled={busyRefresh}
            className="flex items-center justify-center py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shadow-[0_1px_0_rgba(90,70,40,0.10)] relative overflow-hidden
                       bg-[#FFE2C7] text-[#A8430F] border border-[#F2AE7C]
                       hover:bg-[#FFD6B0] active:scale-[0.97] transition-all
                       disabled:opacity-50 disabled:active:scale-100
                       focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B183]"
          >
            Refresh (D)
          </button>
          <button
            onClick={() => setShowAdmin(true)}
            className="flex items-center justify-center py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shadow-[0_1px_0_rgba(90,70,40,0.10)] relative overflow-hidden
                       bg-[#EAE3D6] text-[#574B3C] border border-[#CDBFA9]
                       hover:bg-[#DFD6C4] active:scale-[0.97] transition-all
                       focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9BFAE]"
          >
            Admin
          </button>
        </div>
      </header>

      {/* Room Tabs */}
      <RoomTabs activeId={activeRoom} names={roomNames} onSelect={handleSelectRoom} />

      {/* Editor — card on warm ivory canvas; 3D swing in the direction of travel */}
      <main className="flex-1 px-3 py-3 rise-in" style={{ animationDelay: "90ms", perspective: "1200px" }}>
        <div
          key={activeRoom}
          style={{
            transformOrigin:
              slideDir === "right" ? "left center" : slideDir === "left" ? "right center" : undefined,
          }}
          className={`relative h-full bg-[#FFFDF8] rounded-[24px] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_14px_34px_-22px_rgba(90,70,40,0.45),0_2px_6px_-2px_rgba(90,70,40,0.08)] border border-[#EAE1D1] overflow-hidden ${
            slideDir === "right"
              ? "animate-room-right"
              : slideDir === "left"
              ? "animate-room-left"
              : "animate-fade-slide"
          }`}
        >
          {/* Golden glint sweep on every switch */}
          <span className="card-sheen" aria-hidden="true" />
          <RoomNameBar name={activeName} onRename={handleRename} dot={ROOMS[activeIndex].dot} />
          <EditorField
            roomName={activeName}
            session={activeSession}
            connected={activeSession?.connected ?? false}
            fields={visibleFields}
          />
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-auto px-4 py-3 text-center text-[11px] tracking-wide text-[#A79D8D]">
        Report Duck 2.1.4 · Changes sync in real-time across all devices
      </footer>

      {/* Admin — live overview of all rooms */}
      {showAdmin && (
        <AdminView
          roomIds={ROOM_IDS}
          roomNames={roomNames}
          onClose={() => setShowAdmin(false)}
        />
      )}

      {/* Refresh animation (spinning sweep + progress + check) */}
      {refreshAnim && (
        <RefreshOverlay cleared={refreshAnim.cleared} total={refreshAnim.total} done={refreshAnim.done} />
      )}
    </div>
  );
}
