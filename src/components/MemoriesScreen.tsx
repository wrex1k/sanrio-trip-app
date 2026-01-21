import React from "react";
import { TripEvent } from "../shared";
import TimelineCard from "./TimelineCard";

export default function MemoriesScreen({
  events,
  photoNotes,
  onBack,
  onOpenPhoto,
  onEditPhotoNote,
  memoryMode,
}: {
  events: TripEvent[];
  photoNotes: Record<string, string>;
  onBack: () => void;
  onOpenPhoto: (id: string) => void;
  onEditPhotoNote: (id: string, note: string) => void;
  memoryMode: boolean;
}) {
  return (
    <div className="relative min-h-screen overflow-hidden px-5 pb-10">
      {/* Soft kawaii background */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 -left-20 h-72 w-72 rounded-full bg-pink-200/55 blur-2xl" />
        <div className="absolute top-24 -right-24 h-80 w-80 rounded-full bg-rose-200/45 blur-2xl" />
        <div className="absolute bottom-0 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-fuchsia-200/35 blur-2xl" />

        {/* tiny sparkles/dots */}
        <div
          className="absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 12% 18%, rgba(244,63,94,.35) 0 2px, transparent 3px), radial-gradient(circle at 78% 32%, rgba(236,72,153,.35) 0 2px, transparent 3px), radial-gradient(circle at 28% 72%, rgba(244,114,182,.35) 0 2px, transparent 3px), radial-gradient(circle at 86% 78%, rgba(244,63,94,.30) 0 2px, transparent 3px)",
          }}
        />
      </div>

      {/* Timeline */}
      <div className="relative mt-5 pb-32">
        {/* vertical line */}
        <div className="pointer-events-none absolute left-[18px] top-0 bottom-0 w-px bg-gradient-to-b from-rose-300/60 via-pink-300/40 to-transparent" />

        <div className="space-y-4">
          {events.map((e, idx) => (
            <div key={`${e.type}_${e.at}_${idx}`} className="relative pl-10">
              {/* node */}
              <div className="absolute left-[10px] top-4">
                <div className="h-4 w-4 rounded-full bg-white shadow-sm ring-2 ring-rose-300/70" />
                <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rose-400/80" />
              </div>

              {/* card wrapper glow */}
              <div className="rounded-2xl bg-white/70 shadow-sm ring-1 ring-black/5 backdrop-blur">
                <TimelineCard
                  e={e}
                  photoNote={e.photoId ? photoNotes[e.photoId] : undefined}
                  onOpenPhoto={onOpenPhoto}
                  onEditPhotoNote={onEditPhotoNote}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
