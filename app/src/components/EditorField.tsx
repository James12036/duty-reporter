"use client";

/**
 * EditorField — the room's Yjs-synced textareas.
 *
 * Which boxes are shown depends on the shift mode (2.1.4):
 *  - Refresh (A-B): EOS / Overlapping / Others (all three).
 *  - Refresh (C) / Refresh (D): EOS / Others (Overlapping hidden).
 *
 * Key behaviors:
 *  - Each field's Y.Text is the source of truth (CRDT, no overwrites).
 *  - Textareas are UNCONTROLLED; a diff-based TextareaBinding syncs each one,
 *    so remote typing never resets the local scroll position or caret
 *    (fixes the Report Duck 1.0 "jumps to the top" problem).
 *  - Per-field sizes (and optional label hints) come from ROOM_FIELDS.
 *  - Status row has a fixed height and the remote-typing hint fades in/out via
 *    opacity — no layout shifts while someone else is typing.
 *  - Warm ivory palette (2.1.4): #FAF6EE fields on #FFFDF8 cards.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type * as Y from "yjs";
import { TextareaBinding } from "@/lib/textarea-binding";
import type { RoomField } from "@/config/rooms";
import type { RoomSession } from "@/lib/yjs";

interface EditorFieldProps {
  roomName: string;
  session: RoomSession | null;
  connected: boolean;
  /** The fields to display (mode-dependent — see MODE_FIELD_IDS). */
  fields: readonly RoomField[];
}

interface RemoteUser {
  clientId: number;
  name: string;
  color: string;
}

export default function EditorField({ roomName, session, connected, fields }: EditorFieldProps) {
  const [remoteActivity, setRemoteActivity] = useState(false);
  const [remoteUsers, setRemoteUsers] = useState<RemoteUser[]>([]);
  const activityTimer = useRef<ReturnType<typeof setTimeout>>();

  const markRemoteActivity = useCallback(() => {
    setRemoteActivity(true);
    if (activityTimer.current) clearTimeout(activityTimer.current);
    activityTimer.current = setTimeout(() => setRemoteActivity(false), 1200);
  }, []);

  // ── Presence: who else is viewing this room ─────────────────────
  useEffect(() => {
    const awareness = session?.awareness ?? null;
    if (!awareness) {
      setRemoteUsers([]);
      return;
    }
    const updateUsers = () => {
      const users: RemoteUser[] = [];
      awareness.getStates().forEach((state, clientId) => {
        if (clientId === awareness.clientID) return; // skip local user
        if (state && state.name) {
          users.push({ clientId, name: state.name, color: state.color || "#6366f1" });
        }
      });
      setRemoteUsers(users);
    };
    awareness.on("change", updateUsers);
    updateUsers();
    return () => {
      awareness.off("change", updateUsers);
    };
  }, [session]);

  // ── Cleanup timers on unmount ───────────────────────────────────
  useEffect(() => {
    return () => {
      if (activityTimer.current) clearTimeout(activityTimer.current);
    };
  }, []);

  return (
    <div className="flex flex-col">
      {/* Status row — fixed height, never reflows the textareas */}
      <div className="flex items-center gap-2 px-4 h-10 text-xs whitespace-nowrap overflow-hidden rise-in" style={{ animationDelay: "70ms" }}>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full pl-1.5 pr-2.5 py-1 text-[11px] font-semibold shrink-0 ${
            connected ? "bg-[#E8F0DA] text-[#4F6B2C]" : "bg-[#EFE9DD] text-[#8A8174]"
          }`}
        >
          <span
            className={`inline-block w-1.5 h-1.5 rounded-full ${
              connected ? "bg-[#6C9A3E] animate-pulse" : "bg-[#CDBFA9]"
            }`}
          />
          {connected ? "Live" : "Connecting…"}
        </span>

        {remoteUsers.length > 0 && (
          <div className="flex items-center gap-1.5 text-[#91887C] min-w-0">
            <div className="flex -space-x-1 shrink-0">
              {remoteUsers.slice(0, 3).map((u) => (
                <span
                  key={u.clientId}
                  className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold text-white ring-1 ring-[#FFFDF8]"
                  style={{ backgroundColor: u.color }}
                  title={u.name}
                >
                  {u.name[0]}
                </span>
              ))}
            </div>
            <span className="truncate">
              {remoteUsers.length === 1 ? `${remoteUsers[0].name} is here` : `${remoteUsers.length} others here`}
            </span>
          </div>
        )}

        {/* Fades in/out via opacity — occupies the same space, so no jump */}
        <span
          className={`ml-auto shrink-0 inline-flex items-center gap-1.5 rounded-full bg-[#FCEFD9] text-[#A8620B] px-2 py-0.5 text-[11px] font-medium transition-opacity duration-300 ${
            remoteActivity ? "opacity-100" : "opacity-0"
          }`}
        >
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#D98A1F]" />
          Someone is updating…
        </span>
      </div>

      {/* Visible fields (EOS / Overlapping / Others — mode-dependent) */}
      <div className="px-4 pb-4 flex flex-col gap-4">
        {fields.map((field, i) => (
          <div key={field.id} className="field-in" style={{ animationDelay: `${110 + i * 80}ms` }}>
            <FieldEditor
              roomName={roomName}
              label={field.label}
              hint={field.hint}
              accent={field.accent}
              textareaClass={field.textareaClass}
              ytext={session ? session.fieldText(field.id) : null}
              connected={connected}
              onRemoteActivity={markRemoteActivity}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

// ── One synced textarea (a single room field) ────────────────────

interface FieldEditorProps {
  roomName: string;
  label: string;
  hint: string;
  /** Small accent colour bar shown before the label */
  accent: string;
  textareaClass: string;
  ytext: Y.Text | null;
  connected: boolean;
  onRemoteActivity: () => void;
}

function FieldEditor({
  roomName,
  label,
  hint,
  accent,
  textareaClass,
  ytext,
  connected,
  onRemoteActivity,
}: FieldEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // ── Bind the textarea to the field's Y.Text (diff-based, scroll/caret safe) ──
  useEffect(() => {
    const elt = textareaRef.current;
    if (!elt) return;

    if (!ytext) {
      elt.value = "";
      return;
    }

    const binding = new TextareaBinding(ytext, elt, {
      onRemoteChange: () => onRemoteActivity(),
    });

    return () => {
      binding.destroy();
    };
  }, [ytext, onRemoteActivity]);

  return (
    <div className="flex flex-col">
      <div className="flex items-baseline gap-2 mb-1.5 min-w-0">
        <span className={`self-center inline-block w-[3px] h-3.5 rounded-full ${accent}`} />
        <span className="text-sm font-bold text-brand-800 shrink-0">{label}</span>
        {hint && <span className="text-sm text-[#B1A795] leading-snug">{hint}</span>}
      </div>
      <textarea
        ref={textareaRef}
        placeholder={ytext ? `Enter ${label} details…` : "Connecting…"}
        aria-label={`${label} — ${roomName}`}
        className={`
          w-full ${textareaClass} p-3.5 text-base leading-relaxed
          bg-[#FBF7EE] border border-[#E9DFCC] rounded-2xl
          shadow-[inset_0_1px_2px_rgba(110,90,50,0.05)]
          focus:outline-none focus:ring-2 focus:ring-brand-500/50 focus:border-brand-300 focus:bg-[#FFFDFA]
          resize-none transition-colors duration-200
          placeholder:text-[#B3A999]
          ${!connected ? "opacity-60" : ""}
        `}
      />
    </div>
  );
}
