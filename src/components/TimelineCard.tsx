import React, { useEffect, useState } from "react";
import { TripEvent } from "../shared";

function TypeBadge({ type }: { type: TripEvent["type"] }) {
  if (type === "photo") return null;
  const label =
    type === "checkin"
      ? "Check-in"
      : type === "checkout"
        ? "Check-out"
        : type === "arrival"
          ? "Moment"
          : "";

  const soft =
    type === "arrival"
      ? "bg-rose-50/80 text-pink-700 ring-pink-200/70"
      : type === "checkout"
        ? "bg-fuchsia-50/80 text-fuchsia-700 ring-fuchsia-200/70"
        : "bg-white/70 text-zinc-800 ring-black/5";

  return (
    <div
      className={[
        "inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold",
        "ring-1 shadow-sm backdrop-blur",
        soft,
      ].join(" ")}
    >
      <span className="inline-block h-2 w-2 rounded-full bg-current opacity-70" />
      {label}
      <span aria-hidden className="ml-1 opacity-80">
        🎀
      </span>
    </div>
  );
}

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
  const timeText = (() => {
    const d = new Date(e.at);
    const now = new Date();
    const isSameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
    if (isSameDay) {
      const time = d.toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
      });
      return `Today - ${time}`;
    }
    return d.toLocaleString();
  })();
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);

  // IndexedDB helpers (local copy) to load the photo blob
  const DB_NAME = "sanrio_trip_db";
  const STORE = "photos";

  function openDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE))
          db.createObjectStore(STORE, { keyPath: "id" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbGetPhoto(id: string) {
    const db = await openDB();
    const rec = await new Promise<any>((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return rec;
  }

  useEffect(() => {
    let mounted = true;
    let url: string | null = null;
    async function load() {
      if (e.type !== "photo" || !e.photoId) return;
      try {
        const rec = await idbGetPhoto(e.photoId);
        if (!mounted || !rec) return;
        if (rec.blob) {
          url = URL.createObjectURL(rec.blob);
          setPhotoUrl(url);
        }
      } catch {}
    }
    load();
    return () => {
      mounted = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [e.photoId, e.type]);

  return (
    <div className="relative overflow-hidden rounded-[28px] bg-white/70 backdrop-blur shadow-sm ring-1 ring-black/5">
      {/* subtle top highlight */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-pink-200/25 via-transparent to-rose-200/20" />
      {/* tiny sparkles */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.10]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 18% 22%, rgba(244,63,94,.45) 0 1.8px, transparent 2.6px), radial-gradient(circle at 84% 28%, rgba(236,72,153,.45) 0 1.8px, transparent 2.6px), radial-gradient(circle at 38% 78%, rgba(244,114,182,.45) 0 1.8px, transparent 2.6px)",
        }}
      />

      <div className="relative p-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <TypeBadge type={e.type} />

              <div className="shrink-0 rounded-full bg-white/70 px-3 py-1 text-[11px] font-medium text-zinc-700/80 ring-1 ring-black/5">
                {timeText}
              </div>
            </div>

            {(e.type === "arrival" || e.type === "checkout") && e.note && (
              <div className="mt-2 text-sm text-zinc-800/80 leading-relaxed">
                {e.note}
              </div>
            )}

            {e.type === "photo" && e.photoId && (
              <div className="mt-3">
                {/* Show inline photo when available, otherwise Polaroid-like button */}
                {photoUrl ? (
                  <div className="w-full overflow-hidden rounded-[18px] ring-1 ring-black/5 bg-white/70 shadow-sm">
                    <button
                      className="w-full p-0 bg-transparent rounded-[18px]"
                      onClick={() => onOpenPhoto(e.photoId!)}
                    >
                      <img
                        src={photoUrl}
                        alt={photoNote || "photo"}
                        className="w-full h-56 object-cover rounded-[18px] block"
                      />
                    </button>
                  </div>
                ) : (
                  // Polaroid-like button fallback
                  <button
                    className={[
                      "w-full overflow-hidden rounded-[22px] ring-1 ring-black/5",
                      "bg-white/75 shadow-sm transition active:scale-[0.99]",
                      "hover:bg-white/85",
                    ].join(" ")}
                    onClick={() => onOpenPhoto(e.photoId!)}
                  >
                    <div className="flex items-center justify-between px-4 py-4">
                      <div className="text-sm font-semibold text-zinc-900/80">
                        Open photo
                      </div>
                      <div className="text-base opacity-80">📸</div>
                    </div>

                    <div className="px-4 pb-4">
                      <div className="h-2 w-24 rounded-full bg-pink-200/60" />
                      <div className="mt-2 h-2 w-16 rounded-full bg-rose-200/50" />
                    </div>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
