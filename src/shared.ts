export type UnlockKey =
  | "camera"
  | "gallery"
  | "checkIn"
  | "checkOut"
  | "memories"
  | "export";

export type TripEventType = "checkin" | "photo" | "arrival" | "checkout";

export type TripEvent = {
  type: TripEventType;
  at: number;
  note?: string;
  photoId?: string;
};

export type AppState = {
  introDone: boolean;
  unlocked: Record<UnlockKey, boolean>;
  checkInAt: number | null;
  checkOutAt: number | null;
  tripEvents: TripEvent[];
  photoNotes: Record<string, string>;
};

export type PhotoRecord = {
  id: string;
  at: number;
  blob: Blob;
};

export const ASSETS = {
  wallpaper: "/assets/wallpapers/wall.jpg",
  widget: "/assets/widgets/widget.png",
  icons: {
    camera: "/assets/icons/Camera.png",
    gallery: "/assets/icons/Photos.png",
    checkIn: "/assets/icons/Calendar.png",
    checkOut: "/assets/icons/Clock.png",
    memories: "/assets/icons/Notes.png",
    export: "/assets/icons/Files.png",
    settings: "/assets/icons/Settings.png",
  } as Record<string, string>,
};

export function formatTS(ts: number) {
  const d = new Date(ts);
  return d.toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}
