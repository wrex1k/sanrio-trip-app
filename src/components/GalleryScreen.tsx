import React from "react";
import { PhotoRecord } from "../shared";

export default function GalleryScreen({
  photos,
  onBack,
  onOpenPhoto,
  memoryMode,
}: {
  photos: PhotoRecord[];
  onBack: () => void;
  onOpenPhoto: (id: string) => void;
  memoryMode: boolean;
}) {
  return (
    <div className="px-5">
      <div className="mt-4 flex items-center justify-between">
        <div className="w-[64px]" />
        <div className="font-semibold text-zinc-900/90">Gallery</div>
        <div className="w-[64px]" />
      </div>

      {memoryMode && (
        <div className="mt-3 text-center text-xs text-zinc-800/70">
          Read-only mode
        </div>
      )}

      <div className="mt-5 grid grid-cols-2 gap-4 pb-32">
        {photos.map((p) => {
          const url = URL.createObjectURL(p.blob);
          return (
            <button
              key={p.id}
              className="rounded-[22px] overflow-hidden shadow-2xl bg-white/50 backdrop-blur active:scale-[0.98] transition"
              onClick={() => onOpenPhoto(p.id)}
              onMouseLeave={() => URL.revokeObjectURL(url)}
            >
              <img src={url} alt="" className="w-full h-[150px] object-cover" />
              <div className="px-3 py-2 text-left text-xs text-zinc-800/80">
                {new Date(p.at).toLocaleString()}
              </div>
            </button>
          );
        })}

        {photos.length === 0 && (
          <div className="col-span-2 text-center text-sm text-zinc-800/70 mt-8">
            No photos yet
          </div>
        )}
      </div>
    </div>
  );
}
