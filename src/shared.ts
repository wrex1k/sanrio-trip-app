export type UnlockKey =
  | "camera"
  | "gallery"
  | "checkIn"
  | "checkOut"
  | "sidequest"
  | "memories"
  | "export"
  | "tickets"
  | "settings"
  | "game";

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
  confirmedTickets: Record<number, boolean>;
  emailMessages?: Array<{
    id: string;
    at: number;
    subject: string;
    body: string;
    read?: boolean;
  }>;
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
    tickets: "/assets/icons/Tickets.png",
    game: "/assets/icons/Game.png",
    settings: "/assets/icons/Settings.png",
  } as Record<string, string>,
};

// Wallpapers available in the app — only include files that exist in the
// `public/assets/wallpapers` folder. Update this list if you add/remove files.
export const WALLPAPERS: string[] = [
  "/assets/wallpapers/wall1.jpg",
  "/assets/wallpapers/wall2.jpg",
  "/assets/wallpapers/wall3.jpg",
  "/assets/wallpapers/wall4.jpg",
  "/assets/wallpapers/wall5.jpg",
  "/assets/wallpapers/wall6.jpg",
  "/assets/wallpapers/wall7.jpg",
  "/assets/wallpapers/wall8.jpg",
  "/assets/wallpapers/wall9.jpg",
];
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
