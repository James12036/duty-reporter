/**
 * Yjs + y-websocket integration for Report Duck 2.1.4.
 *
 * - One Y.Doc per room ("room-1" … "room-7"); each room holds THREE Y.Text
 *   fields: "eos", "overlapping", "others".
 * - A shared "meta" room holds the last-refresh timestamp, the editable
 *   room names (Y.Map "roomnames"), and the shift mode ("refreshMode":
 *   "ab" = show all 3 boxes, "c"/"d" = show EOS + Others only).
 * - Batch operations (Refresh / Download / Admin) open short-lived
 *   connections per room so they always act on server state.
 */

import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import { ROOM_FIELDS, type RefreshMode } from "@/config/rooms";

/** Auto-detect WebSocket URL from the current page location. */
function getWsUrl(): string {
  if (typeof window === "undefined") return "ws://localhost:3002";
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}`;
}

export interface RoomSession {
  roomId: string;
  /** Y.Text accessor for one of the room's fields ("eos" | "overlapping" | "others"). */
  fieldText: (fieldId: string) => Y.Text;
  awareness: WebsocketProvider["awareness"];
  connected: boolean;
  /** Subscribe to connection status changes. Returns unsubscribe fn. */
  onStatus: (cb: (connected: boolean) => void) => () => void;
}

export interface MetaSession {
  doc: Y.Doc;
  refreshAt: Y.Text;
  names: Y.Map<string>;
  /** Shift mode set by the last Refresh: "ab" = 3 boxes, "c"/"d" = EOS + Others. */
  refreshMode: Y.Text;
  awareness: WebsocketProvider["awareness"];
  connected: boolean;
  onStatus: (cb: (connected: boolean) => void) => () => void;
}

type SessionEntry = {
  doc: Y.Doc;
  provider: WebsocketProvider;
  awareness: WebsocketProvider["awareness"];
};

const sessions = new Map<string, SessionEntry>();
const META_ROOM = "meta";

// ── User identity (lazy, browser-only) ──────────────────────────

let _userIdentity: { name: string; color: string } | null = null;

function getUserIdentity(): { name: string; color: string } {
  if (_userIdentity) return _userIdentity;
  if (typeof window === "undefined") return { name: "User", color: "#6366f1" };

  const colors = [
    "#ef4444", "#f97316", "#eab308", "#22c55e",
    "#06b6d4", "#3b82f6", "#8b5cf6", "#ec4899",
  ];
  const animals = [
    "Fox", "Wolf", "Bear", "Hawk", "Lynx",
    "Otter", "Raven", "Deer", "Falcon", "Puma",
  ];
  try {
    const stored = sessionStorage.getItem("duck2-user");
    if (stored) return JSON.parse(stored);
  } catch { /* ignore */ }

  const identity = {
    name: animals[Math.floor(Math.random() * animals.length)],
    color: colors[Math.floor(Math.random() * colors.length)],
  };
  try { sessionStorage.setItem("duck2-user", JSON.stringify(identity)); } catch { /* ignore */ }
  _userIdentity = identity;
  return identity;
}

function makeStatusSubscriber(e: SessionEntry) {
  return (cb: (connected: boolean) => void) => {
    const handler = ({ status }: { status: string }) => cb(status === "connected");
    e.provider.on("status", handler);
    cb(e.provider.wsconnected); // emit current state immediately
    return () => e.provider.off("status", handler);
  };
}

// ── Room connections ────────────────────────────────────────────

function createSession(roomId: string): SessionEntry {
  const doc = new Y.Doc();
  const provider = new WebsocketProvider(getWsUrl(), roomId, doc, {
    connect: true,
    maxBackoffTime: 10000,
  });
  provider.awareness.setLocalState(getUserIdentity());

  const entry: SessionEntry = { doc, provider, awareness: provider.awareness };
  sessions.set(roomId, entry);
  return entry;
}

export function connectRoom(roomId: string): RoomSession {
  const entry = sessions.get(roomId) ?? createSession(roomId);
  return {
    roomId,
    fieldText: (fieldId: string) => entry.doc.getText(fieldId),
    awareness: entry.awareness,
    connected: entry.provider.wsconnected,
    onStatus: makeStatusSubscriber(entry),
  };
}

export function disconnectRoom(roomId: string) {
  const s = sessions.get(roomId);
  if (s) {
    s.provider.disconnect();
    s.doc.destroy();
    sessions.delete(roomId);
  }
}

export function disconnectAll() {
  sessions.forEach((_, id) => disconnectRoom(id));
}

// ── Meta room (last refresh + shared room names + shift mode) ───

function createMetaSession(): SessionEntry {
  const doc = new Y.Doc();
  const provider = new WebsocketProvider(getWsUrl(), META_ROOM, doc, {
    connect: true,
    maxBackoffTime: 10000,
  });
  provider.awareness.setLocalState(null);

  const entry: SessionEntry = { doc, provider, awareness: provider.awareness };
  sessions.set(META_ROOM, entry);
  return entry;
}

export function connectMeta(): MetaSession {
  const entry = sessions.get(META_ROOM) ?? createMetaSession();
  return {
    doc: entry.doc,
    refreshAt: entry.doc.getText("refreshAt"),
    names: entry.doc.getMap<string>("roomnames"),
    refreshMode: entry.doc.getText("refreshMode"),
    awareness: entry.awareness,
    connected: entry.provider.wsconnected,
    onStatus: makeStatusSubscriber(entry),
  };
}

/** Normalize a raw stored refresh mode (legacy "ac" / anything unknown → "ab"). */
export function normalizeRefreshMode(raw: string): RefreshMode {
  const v = raw.trim();
  if (v === "c") return "c";
  if (v === "d") return "d";
  return "ab";
}

/** Write the last-refresh timestamp into the meta room (sync-safe). */
export async function writeRefreshTimestamp(ts: string): Promise<void> {
  const doc = new Y.Doc();
  const provider = new WebsocketProvider(getWsUrl(), META_ROOM, doc, {
    connect: true,
    maxBackoffTime: 5000,
  });

  // Wait for sync with a timeout so this can never hang forever
  await waitForSync(provider, 10000);

  const ytext = doc.getText("refreshAt");
  ytext.delete(0, ytext.length);
  ytext.insert(0, ts);

  // Allow the change to propagate before disconnecting
  await new Promise((r) => setTimeout(r, 1200));

  provider.disconnect();
  doc.destroy();
}

/** Rename one room (shared with every officer). */
export function setRoomName(roomId: string, name: string): void {
  const meta = connectMeta();
  meta.names.set(roomId, name);
}

// ── Batch operations ────────────────────────────────────────────

/** Resolve once the provider has synced, or give up after ms. */
function waitForSync(provider: WebsocketProvider, ms = 8000): Promise<void> {
  return new Promise<void>((resolve) => {
    if (provider.synced) { resolve(); return; }
    const timer = setTimeout(() => resolve(), ms);
    provider.once("sync", () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

/** Clear every field of every room. Connects to each room, waits for sync, clears, then disconnects. */
export async function clearRoomsContent(roomIds: string[]): Promise<void> {
  const providers: WebsocketProvider[] = [];

  for (const id of roomIds) {
    const doc = new Y.Doc();
    const provider = new WebsocketProvider(getWsUrl(), id, doc, {
      connect: true,
      maxBackoffTime: 5000,
    });
    providers.push(provider);

    await waitForSync(provider);

    for (const field of ROOM_FIELDS) {
      const ytext = doc.getText(field.id);
      ytext.delete(0, ytext.length);
    }
  }

  // Allow changes to propagate to all peers before disconnecting
  await new Promise((r) => setTimeout(r, 600));

  for (const p of providers) {
    p.disconnect();
    p.doc.destroy();
  }
}

/**
 * Refresh: clear every field of every room, apply the shift's room names to
 * all users, and set the shift mode (2.1.4: A-B shows all 3 boxes; C shows
 * EOS + Others with the A-B names; D shows EOS + Others with the D names).
 * No template content is written.
 */
export async function refreshRooms(
  roomIds: string[],
  names: string[],
  mode: RefreshMode,
  onProgress?: (cleared: number, total: number) => void
): Promise<void> {
  const providers: WebsocketProvider[] = [];

  for (let i = 0; i < roomIds.length; i++) {
    const id = roomIds[i];
    const doc = new Y.Doc();
    const provider = new WebsocketProvider(getWsUrl(), id, doc, {
      connect: true,
      maxBackoffTime: 5000,
    });
    providers.push(provider);

    await waitForSync(provider);

    for (const field of ROOM_FIELDS) {
      const ytext = doc.getText(field.id);
      ytext.delete(0, ytext.length);
    }

    onProgress?.(i + 1, roomIds.length);
  }

  // Allow changes to propagate to all peers before disconnecting
  await new Promise((r) => setTimeout(r, 600));

  for (const p of providers) {
    p.disconnect();
    p.doc.destroy();
  }

  const meta = connectMeta();
  meta.doc.transact(() => {
    roomIds.forEach((id, i) => {
      meta.names.set(id, names[i] ?? `Room ${i + 1}`);
    });
    const modeText = meta.refreshMode;
    modeText.delete(0, modeText.length);
    modeText.insert(0, mode);
  }, "refresh-rooms");
}

/**
 * Observe every room's three fields in real time (used by the Admin overview).
 * Snapshot shape: { [roomId]: { [fieldId]: text } }.
 * Opens silent temporary connections (no presence) — call the returned
 * function to tear them all down.
 */
export function observeRooms(
  roomIds: string[],
  onUpdate: (snapshot: Record<string, Record<string, string>>) => void
): () => void {
  const snapshot: Record<string, Record<string, string>> = {};
  const entries: { provider: WebsocketProvider; doc: Y.Doc }[] = [];

  const emit = () => onUpdate({ ...snapshot });

  roomIds.forEach((id) => {
    const doc = new Y.Doc();
    const provider = new WebsocketProvider(getWsUrl(), id, doc, {
      connect: true,
      maxBackoffTime: 10000,
    });
    provider.awareness.setLocalState(null); // silent observer — no presence dot

    const fields: Record<string, string> = {};
    snapshot[id] = fields;

    const readAll = () => {
      for (const field of ROOM_FIELDS) fields[field.id] = doc.getText(field.id).toString();
      emit();
    };

    for (const field of ROOM_FIELDS) {
      doc.getText(field.id).observe(readAll);
    }
    provider.on("sync", readAll);

    entries.push({ provider, doc });
  });

  return () => {
    entries.forEach(({ provider, doc }) => {
      provider.disconnect();
      doc.destroy();
    });
  };
}

/** Collect all rooms' fields and return formatted text. */
export function collectAllContent(roomIds: string[], labels: string[]): Promise<string> {
  return (async () => {
    const providers: WebsocketProvider[] = [];
    const rooms: { label: string; fields: { label: string; text: string }[] }[] = [];

    for (let i = 0; i < roomIds.length; i++) {
      const id = roomIds[i];
      const doc = new Y.Doc();
      const provider = new WebsocketProvider(getWsUrl(), id, doc, {
        connect: true,
        maxBackoffTime: 5000,
      });
      providers.push(provider);

      await waitForSync(provider);

      rooms.push({
        label: labels[i] ?? id,
        fields: ROOM_FIELDS.map((field) => ({
          label: field.label,
          text: doc.getText(field.id).toString().trim(),
        })),
      });
    }

    // Disconnect all temporary connections
    for (const p of providers) {
      p.disconnect();
      p.doc.destroy();
    }

    // Build formatted output
    const lines: string[] = [];
    const now = new Date().toLocaleString("en-GB", { dateStyle: "full", timeStyle: "short" });
    lines.push(`Report Duck 2.1.4 — ${now}`);
    lines.push("=".repeat(40));
    lines.push("");

    for (const { label, fields } of rooms) {
      lines.push(`[${label}]`);
      for (const field of fields) {
        lines.push(`${field.label}:`);
        lines.push(field.text || "(empty)");
        lines.push("");
      }
    }

    return lines.join("\n");
  })();
}

/** Trigger a .txt download in the browser. */
export function downloadAsFile(filename: string, content: string) {
  if (typeof window === "undefined") return;
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
