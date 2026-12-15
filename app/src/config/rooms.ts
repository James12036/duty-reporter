/**
 * Report Duck 2.1.4 — rooms, fields & shift presets.
 *
 * 7 rooms, each backed by its own Yjs room ("room-1" … "room-7").
 * Every room holds THREE text fields: EOS, Overlapping, Others.
 * Room NAMES are shared state (stored in the meta room's "roomnames" map),
 * so anyone can rename a room by hand and every officer sees the new name.
 */

export interface RoomConfig {
  id: string;
  /** Shown until someone refreshes / renames (or on a fresh server) */
  defaultName: string;
  /** Active tab styling: muted tinted background + matching text colour */
  active: string;
  /** Small colour dot shown next to the room name (tab + card header) */
  dot: string;
}

export const ROOMS: RoomConfig[] = [
  { id: "room-1", defaultName: "Room 1", active: "bg-[#F6E3D7] text-[#8A4A2B] border-[#E1B79C]", dot: "bg-[#C2744A]" },
  { id: "room-2", defaultName: "Room 2", active: "bg-[#E1EAF2] text-[#33526B] border-[#B7CCDD]", dot: "bg-[#5B7F9E]" },
  { id: "room-3", defaultName: "Room 3", active: "bg-[#E7EDD6] text-[#4A5D28] border-[#C5D3A4]", dot: "bg-[#7A8A3F]" },
  { id: "room-4", defaultName: "Room 4", active: "bg-[#EDE2F1] text-[#5B4370] border-[#CDB9D8]", dot: "bg-[#7E5E94]" },
  { id: "room-5", defaultName: "Room 5", active: "bg-[#F6EAC8] text-[#7A5B12] border-[#E2C87E]", dot: "bg-[#B98A2E]" },
  { id: "room-6", defaultName: "Room 6", active: "bg-[#EBE4D8] text-[#574B3C] border-[#CEBFAA]", dot: "bg-[#8A7A64]" },
  { id: "room-7", defaultName: "Room 7", active: "bg-[#DCEAE3] text-[#2F5D4E] border-[#A9C9BC]", dot: "bg-[#3F7A67]" },
];

export const ROOM_IDS = ROOMS.map((r) => r.id);

export const DEFAULT_ROOM_NAMES = ROOMS.map((r) => r.defaultName);

/**
 * The three text fields inside every room (2.1.4).
 * Sizes: EOS 37.5vh (30vh +25%); Overlapping / Others 20.8vh (16vh +30%).
 * hint = small grey helper text shown next to the field label.
 */
export const ROOM_FIELDS = [
  { id: "eos", label: "EOS", textareaClass: "h-[37.5vh] min-h-[200px]", hint: "", accent: "bg-[#2C5385]" },
  { id: "overlapping", label: "Overlapping", textareaClass: "h-[20.8vh] min-h-[110px]", hint: "(Nil result is also required to input)", accent: "bg-[#7E5E94]" },
  {
    id: "others",
    label: "Others",
    textareaClass: "h-[20.8vh] min-h-[110px]",
    hint: "(Any MI or Misunderstanding Case, Snap Check, ASGP, MTR Patrol, C/P, etc)",
    accent: "bg-[#B98A2E]",
  },
] as const;

export type RoomField = (typeof ROOM_FIELDS)[number];
export type RoomFieldId = RoomField["id"];

/**
 * Which text boxes each shift shows (2.1.4):
 *  - Refresh (A-B): all three fields.
 *  - Refresh (C): EOS + Others only (Overlapping hidden).
 *  - Refresh (D): EOS + Others only (Overlapping hidden).
 * Stored in the meta room as the "refreshMode" text so it syncs to everyone.
 */
export type RefreshMode = "ab" | "c" | "d";

export const MODE_FIELD_IDS: Record<RefreshMode, readonly RoomFieldId[]> = {
  ab: ["eos", "overlapping", "others"],
  c: ["eos", "others"],
  d: ["eos", "others"],
};

/** Room names applied by "Refresh (A-B)" (and, with fewer boxes, "Refresh (C)") */
export const AB_ROOM_NAMES = [
  "MP CW",
  "SUP CW",
  "MP SKW",
  "SUP SKW",
  "SUP SO",
  "Other 1",
  "Other 2",
];

/** Room names applied by "Refresh (D)" */
export const D_ROOM_NAMES = ["D", "D2", "D7", "H3", "Other 1", "Other 2", "Other 3"];
