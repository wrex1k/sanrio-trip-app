import React from "react";
import { TripEvent } from "../shared";
import TimelineCard from "./TimelineCard";

export default function MemoriesScreen({
  memoryMode,
  events,
  photoNotes,
  onBack,
  onOpenPhoto,
  onEditPhotoNote,
  swipeDx,
  swipeActive,
  swipeAnimating,
}: {
  memoryMode: boolean;
  events: TripEvent[];
  photoNotes: Record<string, string>;
  onBack: () => void;
  onOpenPhoto: (id: string) => void;
  onEditPhotoNote: (id: string, note: string) => void;
  swipeDx?: number;
  swipeActive?: boolean;
  swipeAnimating?: boolean;
}) {
  const contentStyle: React.CSSProperties = (() => {
    try {
      if (!swipeActive && !swipeAnimating) return {};
      const w = typeof window !== "undefined" ? window.innerWidth : 375;
      const progress = Math.min(1, (swipeDx || 0) / w);
      const scale = 1 - progress * 0.02;
      return {
        transform: `translateX(${swipeDx}px) scale(${scale})`,
        transition: swipeAnimating ? "transform 200ms ease-out" : "none",
      } as React.CSSProperties;
    } catch {
      return {};
    }
  })();

  return (
    <div className="min-h-screen px-5 pb-10" style={contentStyle}>
      <div className="flex items-center gap-3 mt-3 mb-2">
        <button
          onClick={onBack}
          className="rounded-full bg-white/6 px-3 py-2"
          aria-label="Back"
        >
          ‹
        </button>
        <div className="text-lg font-semibold">Memories</div>
      </div>

      {/* Timeline */}
      <div className="relative mt-5 pb-32">
        {/* vertical line */}
        <div className="pointer-events-none absolute left-[18px] top-0 bottom-0 w-px bg-zinc-200" />

        <div className="space-y-4">
          {events.map((e, idx) => (
            <div key={`${e.type}_${e.at}_${idx}`} className="relative pl-10">
              {/* node */}
              <div className="absolute left-[10px] top-4">
                <div className="h-4 w-4 rounded-full bg-white ring-2 ring-zinc-200" />
                <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-zinc-400" />
              </div>

              {/* card */}
              <TimelineCard
                e={e}
                photoNote={e.photoId ? photoNotes[e.photoId] : undefined}
                onOpenPhoto={onOpenPhoto}
                onEditPhotoNote={onEditPhotoNote}
              />
            </div>
          ))}

          {events.length === 0 && (
            <div className="mt-8 text-center text-sm text-zinc-800/70">No memories yet</div>
          )}
        </div>
      </div>
    </div>
  );
}
