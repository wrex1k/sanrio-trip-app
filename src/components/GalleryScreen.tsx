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
  const [thumbs, setThumbs] = React.useState<Record<string, string>>({});
  React.useEffect(() => {
    const map: Record<string, string> = {};
    photos.forEach((p) => {
      try {
        map[p.id] = URL.createObjectURL(p.blob);
      } catch {
        map[p.id] = "";
      }
    });
    setThumbs(map);
    return () => Object.values(map).forEach((u) => u && URL.revokeObjectURL(u));
  }, [photos]);

  return (
    <div className="px-3">
      {memoryMode && (
        <div className="mt-3 text-center text-xs text-zinc-800/70">
          Read-only mode
        </div>
      )}

      <div className="mt-4 grid grid-cols-3 gap-2 pb-32">
        {photos.map((p) => (
          <button
            key={p.id}
            onClick={() => onOpenPhoto(p.id)}
            className="overflow-hidden active:scale-[0.98] transition"
            aria-label="Open photo"
          >
            <img
              src={thumbs[p.id] ?? ""}
              alt=""
              className="w-full aspect-square object-cover"
            />
          </button>
        ))}

        {photos.length === 0 && (
          <div className="col-span-3 text-center text-sm text-zinc-800/70 mt-8">
            No photos yet
          </div>
        )}
      </div>
    </div>
  );
}
