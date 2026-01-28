import React, { useEffect, useMemo, useState } from "react";
import { TripEvent } from "../shared";

function TypeBadge({ e }: { e: TripEvent }) {
  const rawNote = (e as any).note as string | undefined;
  const explicitSidequest = (e as any).sidequestNote as string | undefined;
  let label = "";
  let emoji = "🎀";
  let soft = "bg-white/70 text-zinc-800 ring-black/5";

  if (e.type === "photo") {
    label = "Photo";
    emoji = "📸";
    soft = "bg-sky-50/80 text-sky-700 ring-sky-200/70";
  } else if (e.type === "checkin") {
    label = "Check-in";
    emoji = "📍";
    soft = "bg-emerald-50/80 text-emerald-700 ring-emerald-200/70";
  } else if (e.type === "checkout") {
    label = "Check-out";
    emoji = "🏁";
    soft = "bg-fuchsia-50/80 text-fuchsia-700 ring-fuchsia-200/70";
  } else if (e.type === "arrival") {
    if (explicitSidequest || (rawNote && rawNote.startsWith("Sidequest:"))) {
      label = "Sidequest";
      emoji = "🧭";
      soft = "bg-rose-50/80 text-pink-700 ring-pink-200/70";
    } else {
      // If this arrival is a ticket confirmation, show a short badge
      // (e.g. "ticket ✨") while keeping the full note text in the
      // body paragraph below.
      if (rawNote && /^Ticket\b/.test(rawNote)) {
        label = "Ticket";
      } else {
        label = rawNote || "Moment";
      }
      emoji = "✨";
      soft = "bg-amber-50/80 text-amber-800 ring-amber-200/70";
    }
  }

  if (!label) return null;

  return (
    <div
      className={[
        "inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold",
        "ring-1 shadow-sm",
        soft,
      ].join(" ")}
    >
      <span className="inline-block h-2 w-2 rounded-full bg-current opacity-70" />
      {label}
      <span aria-hidden className="ml-1 opacity-80">
        {emoji}
      </span>
    </div>
  );
}

function ConfirmBadge({ confirmed }: { confirmed?: boolean }) {
  if (!confirmed) return null;
  return (
    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
      confirmed
    </span>
  );
}

function TicketBadge({ ticket }: { ticket?: any }) {
  if (!ticket) return null;
  const text =
    typeof ticket === "string"
      ? ticket
      : typeof ticket === "boolean"
        ? "Ticket"
        : (ticket.label ?? "Ticket");
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-sky-50 px-2.5 py-1 text-[11px] font-medium text-sky-700">
      🎟️ {text}
    </span>
  );
}

function MetaPill({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-zinc-50 px-3 py-1 text-[11px] font-medium text-zinc-600">
      {children}
    </span>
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
  const timeText = useMemo(() => {
    const d = new Date(e.at);
    const now = new Date();
    const isSameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
    const time = d.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    });
    return isSameDay ? `Today · ${time}` : d.toLocaleString();
  }, [e.at]);

  const [photoUrl, setPhotoUrl] = useState<string | null>(null);

  // IndexedDB helpers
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

  const title = (e as any).title ?? (e as any).name ?? e.type;
  let note = (e as any).note as string | undefined;
  let sidequestNote = (e as any).sidequestNote as string | undefined;

  // If a sidequest was recorded as a note like "Sidequest: ...", prefer
  // to surface it via `sidequestNote` and avoid showing it in the generic
  // note paragraph. This keeps the badge text concise (just "Sidequest").
  if (!sidequestNote && note && note.startsWith("Sidequest:")) {
    sidequestNote = note.replace(/^Sidequest:\s*/i, "");
    note = undefined;
  }
  const ticket = (e as any).ticket;
  const confirmed = (e as any).confirmed as boolean | undefined;

  return (
    <div className="rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <TypeBadge e={e} />
              <ConfirmBadge confirmed={confirmed} />
              <TicketBadge ticket={ticket} />
            </div>
          </div>
          <div className="shrink-0">
            <MetaPill>{timeText}</MetaPill>
          </div>
        </div>

        {(e.type === "arrival" ||
          e.type === "checkout" ||
          e.type === "checkin") &&
          note && (
            <p className="mt-3 text-sm leading-relaxed text-zinc-700">{note}</p>
          )}

        {sidequestNote && (
          <div className="mt-3 text-sm text-zinc-900">{sidequestNote}</div>
        )}

        {e.type === "photo" && e.photoId && (
          <div className="mt-3">
            {photoUrl ? (
              <button
                className="w-full overflow-hidden rounded-xl ring-1 ring-black/5"
                onClick={() => onOpenPhoto(e.photoId!)}
              >
                <img
                  src={photoUrl}
                  alt={photoNote || "photo"}
                  className="h-56 w-full object-cover block"
                />
              </button>
            ) : (
              <button
                className="w-full rounded-xl bg-zinc-50 px-4 py-4 text-sm font-medium text-zinc-800 ring-1 ring-black/5 active:scale-[0.99]"
                onClick={() => onOpenPhoto(e.photoId!)}
              >
                Open photo <span className="ml-2">📸</span>
              </button>
            )}

            {photoNote && (
              <div className="mt-2 rounded-xl bg-zinc-50 px-3 py-2 text-xs text-zinc-600">
                {photoNote}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
