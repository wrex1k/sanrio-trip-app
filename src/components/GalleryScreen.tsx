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
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  const onChoose = () => {
    inputRef.current?.click();
  };

  const onFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const arr = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (!arr.length) return;
    // Delegate actual upload handling to parent via custom event
    try {
      window.dispatchEvent(
        new CustomEvent("galleryUploadFiles", { detail: arr }),
      );
    } catch {}
  };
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
      {!memoryMode && <></>}
      {memoryMode && (
        <div className="mt-3 text-center text-xs text-zinc-800/70">
          Read-only mode
        </div>
      )}

      <div className="mt-4 h-[100dvh] overflow-y-auto pb-32">
        <div className="grid grid-cols-3 gap-2">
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

      {/* Bottom-centered upload button (hidden in memory mode) */}
      {!memoryMode && (
        <div className="fixed left-1/2 z-40 -translate-x-1/2 bottom-[calc(env(safe-area-inset-bottom)+140px)]">
          <button
            onClick={onChoose}
            className="rounded-md bg-white/80 px-4 py-2 text-sm shadow-md"
          >
            Upload photos
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => onFiles(e.target.files)}
          />
        </div>
      )}
    </div>
  );
}
