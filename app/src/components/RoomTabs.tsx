"use client";

/**
 * RoomTabs — Horizontal scrollable tab bar for the 7 rooms.
 * Labels are the shared, editable room names (fall back to "Room N").
 * Each room carries its own muted colour dot so tabs stay distinguishable
 * on the warm ivory palette (2.1.4 design refresh).
 */

import { ROOMS } from "@/config/rooms";

interface RoomTabsProps {
  activeId: string;
  names: string[];
  onSelect: (id: string) => void;
}

export default function RoomTabs({ activeId, names, onSelect }: RoomTabsProps) {
  return (
    <nav className="sticky top-0 z-20 bg-[#F7F3EA]/90 backdrop-blur-md border-b border-[#EAE2D2]/80 rise-in" style={{ animationDelay: "60ms" }}>
      <div
        className="flex overflow-x-auto snap-x snap-mandatory scrollbar-hide px-3 py-2 gap-1.5
                   [mask-image:linear-gradient(to_right,black_0,black_calc(100%-24px),transparent_100%)]"
      >
        {ROOMS.map((room, i) => {
          const isActive = activeId === room.id;
          const label = names[i] || room.defaultName;
          return (
            <button
              key={room.id}
              onClick={() => onSelect(room.id)}
              className={`
                flex-shrink-0 snap-start inline-flex items-center gap-1.5 px-3 py-1.5
                text-[13px] font-semibold whitespace-nowrap rounded-full border
                relative overflow-hidden
                transition-all duration-200 active:scale-[0.96]
                focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500
                ${
                  isActive
                    ? `${room.active} tab-pop shadow-[0_2px_6px_-2px_rgba(90,70,40,0.28)]`
                    : "border-transparent text-[#8A8174] hover:text-[#5D564B] hover:bg-[#EFE8DA]"
                }
              `}
            >
              <span
                className={`inline-block w-1.5 h-1.5 rounded-full ${room.dot} ${
                  isActive ? "" : "opacity-60"
                }`}
              />
              {label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
