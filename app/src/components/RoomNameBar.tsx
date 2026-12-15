"use client";

/**
 * RoomNameBar — shows the active room's name and lets anyone rename it.
 * The new name is written to the shared meta room, so every officer sees it.
 */

import { useEffect, useRef, useState } from "react";

interface RoomNameBarProps {
  name: string;
  onRename: (name: string) => void;
  /** Tailwind bg class for the room's colour dot */
  dot?: string;
}

const MAX_NAME_LENGTH = 24;

export default function RoomNameBar({ name, onRename, dot }: RoomNameBarProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing) setDraft(name);
  }, [name, editing]);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  const save = () => {
    const trimmed = draft.trim();
    if (trimmed && trimmed !== name) onRename(trimmed);
    setEditing(false);
  };

  const cancel = () => {
    setDraft(name);
    setEditing(false);
  };

  return (
    <div className="rise-in flex items-center justify-between gap-2 px-4 pt-3 pb-1.5 min-h-[44px]" style={{ animationDelay: "30ms" }}>
      {editing ? (
        <>
          <input
            ref={inputRef}
            type="text"
            value={draft}
            maxLength={MAX_NAME_LENGTH}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") save();
              if (e.key === "Escape") cancel();
            }}
            placeholder="Room name"
            aria-label="Room name"
            className="flex-1 min-w-0 px-2.5 py-1.5 text-sm font-semibold rounded-lg border border-[#E6DDCB] bg-[#FFFDF8]
                       focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-300"
          />
          <button
            onClick={save}
            className="shrink-0 px-2 py-1 rounded-md text-[11px] font-medium relative overflow-hidden
                       bg-emerald-50 text-emerald-800 border border-emerald-200
                       hover:bg-emerald-100 active:scale-[0.97] transition-all
                       focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            Save
          </button>
          <button
            onClick={cancel}
            className="shrink-0 px-2 py-1 rounded-md text-[11px] font-medium relative overflow-hidden
                       bg-[#FAF6EC] text-[#7C7263] border border-[#E6DDCB]
                       hover:bg-[#F3EDDF] active:scale-[0.97] transition-all
                       focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9BFAE]"
          >
            Cancel
          </button>
        </>
      ) : (
        <>
          <div className="flex items-center gap-2 min-w-0">
            {dot ? (
              <span className={`inline-block w-2 h-2 rounded-full shrink-0 ${dot}`} />
            ) : null}
            <h2 className="min-w-0 truncate font-display text-[19px] font-semibold leading-tight text-brand-800">
              {name}
            </h2>
          </div>
          <button
            onClick={() => setEditing(true)}
            className="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium relative overflow-hidden
                       bg-[#F6F0E3] text-[#7C7263] border border-[#E7DDCA]
                       hover:bg-[#F0E8D8] active:scale-[0.97] transition-all
                       focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9BFAE]"
          >
            ✏️ Rename
          </button>
        </>
      )}
    </div>
  );
}
