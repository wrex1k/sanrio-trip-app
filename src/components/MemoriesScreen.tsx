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
    <div className="px-5">
      <div className="mt-4 flex items-center justify-between">
        <div className="w-[64px]" />
        <div className="font-semibold text-zinc-900/90">Memories</div>
        <div className="w-[64px]" />
      </div>

      {memoryMode && (
        <div className="mt-3 text-center text-xs text-zinc-800/70">
          Memory mode
        </div>
      )}

      <div className="mt-5 space-y-4 pb-32">
        {events.map((e, idx) => (
          <TimelineCard
            key={`${e.type}_${e.at}_${idx}`}
            e={e}
            photoNote={e.photoId ? photoNotes[e.photoId] : undefined}
            onOpenPhoto={onOpenPhoto}
            onEditPhotoNote={onEditPhotoNote}
          />
        ))}
        {events.length === 0 && (
          <div className="text-center text-sm text-zinc-800/70 mt-10">
            Nothing yet
          </div>
        )}
      </div>
    </div>
  );
}
