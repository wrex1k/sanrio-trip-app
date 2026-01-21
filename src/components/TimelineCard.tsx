import React from "react";
import { TripEvent } from "../shared";

export default function TimelineCard({
  e,
  photoNote,
  onOpenPhoto,
  onEditPhotoNote,
}: {
  e: TripEvent;
  photoNote?: string;
  onOpenPhoto: (id: string) => void;
  onEditPhotoNote: (id: string, note: string) => void;
}) {
  const title =
    e.type === "checkin"
      ? "Check-in"
      : e.type === "checkout"
        ? "Check-out"
        : e.type === "arrival"
          ? "Moment"
          : "Photo";

  return (
    <div className="rounded-[28px] bg-white/60 backdrop-blur shadow-2xl p-4">
      <div className="flex items-start justify-between">
        <div className="font-semibold text-zinc-900/90">{title}</div>
        <div className="text-xs text-zinc-700/80">
          {new Date(e.at).toLocaleString()}
        </div>
      </div>

      {e.type === "arrival" && (
        <div className="mt-2 text-sm text-zinc-800/80">{e.note}</div>
      )}

      {e.type === "checkout" && (
        <div className="mt-2 text-sm text-zinc-800/80">
          {e.note || "End of trip"}
        </div>
      )}

      {e.type === "photo" && e.photoId && (
        <div className="mt-3">
          <button
            className="w-full rounded-[24px] bg-white/55 overflow-hidden shadow active:scale-[0.99] transition"
            onClick={() => onOpenPhoto(e.photoId!)}
          >
            <div className="px-4 py-4 text-center text-sm font-semibold text-zinc-900/80">
              Open photo
            </div>
          </button>
          <div className="mt-3">
            <div className="text-xs text-zinc-700/80 mb-1">Description</div>
            <input
              value={photoNote || ""}
              onChange={(ev) => onEditPhotoNote(e.photoId!, ev.target.value)}
              className="w-full rounded-2xl px-4 py-3 bg-white/80 backdrop-blur shadow-inner outline-none text-sm"
              placeholder="Add a short description"
              type="text"
            />
          </div>
        </div>
      )}
    </div>
  );
}
