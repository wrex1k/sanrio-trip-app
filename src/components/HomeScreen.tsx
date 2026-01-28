import React, { useEffect, useState } from "react";
import { AppState, UnlockKey } from "../shared";
import LockGlyph from "./LockGlyph";

function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}

export default function HomeScreen({
  state,
  tripActive,
  memoryMode,
  onTapIcon,
  onAddMoment,
  onGoMemories,
  onGoSettings,
  onGoEmail,
  onGoTickets,
  onOpenEditor,
  onOpenSidequest,
  sidequestUnlocked,
  stopWidget,
  widgetIndex,
  setWidgetIndex,
}: {
  state: AppState;

  tripActive: boolean;
  memoryMode: boolean;
  onTapIcon: (k: UnlockKey) => void;
  onAddMoment: () => void;
  onGoMemories: () => void;
  onGoSettings: () => void;
  onGoTickets?: () => void;
  onOpenEditor?: () => void;
  onOpenSidequest?: () => void;
  sidequestUnlocked?: boolean;
  stopWidget?: boolean;
  widgetIndex?: number;
  setWidgetIndex?: React.Dispatch<React.SetStateAction<number>>;
  onGoEmail?: () => void;
}) {
  const ASSETS = {
    widgets: ["/assets/widgets/widget.png", "/assets/widgets/widget1.png"],
    icons: {
      camera: "/assets/icons/Camera.png",
      gallery: "/assets/icons/Photos.png",
      email: "/assets/icons/Gmail.png",
      editor: "/assets/icons/Editor.png",
      sidequest: "/assets/icons/Magnifier.png",
      game: "/assets/icons/Game.png",
      tickets: "/assets/icons/Tickets.png",
      checkIn: "/assets/icons/Calendar.png",
      checkOut: "/assets/icons/Clock.png",
      memories: "/assets/icons/Notes.png",
      export: "/assets/icons/Files.png",
      settings: "/assets/icons/Settings.png",
    } as Record<string, string>,
  };

  const icons: Array<{
    key:
      | UnlockKey
      | "settings"
      | "tickets"
      | "game"
      | "editor"
      | "sidequest"
      | "email";
    label: string;
    isSettings?: boolean;
  }> = [
    { key: "camera", label: "Camera" },
    { key: "gallery", label: "Gallery" },
    { key: "tickets", label: "Tickets" },
    { key: "sidequest", label: "Sidequest" },
    { key: "email", label: "Email" },
    { key: "game", label: "Racing" },
    { key: "editor", label: "Editor" },
    { key: "checkIn", label: "Check-in" },
    { key: "checkOut", label: "Check-out" },
    { key: "memories", label: "Memories" },
    { key: "export", label: "Export" },
    { key: "settings", label: "Settings", isSettings: true },
  ];

  // support global widget control via props passed from App; if not provided, keep local state
  const [localWidgetIndex, setLocalWidgetIndex] = useState(0);

  useEffect(() => {
    if (stopWidget) {
      // stop cycling, preserve current index
      return;
    }
    const t = setInterval(() => {
      if (typeof setWidgetIndex === "function") {
        setWidgetIndex((i) => (i + 1) % ASSETS.widgets.length);
      } else {
        setLocalWidgetIndex((i) => (i + 1) % ASSETS.widgets.length);
      }
    }, 3500);
    return () => clearInterval(t);
  }, [stopWidget, setWidgetIndex]);

  const displayedWidgetIndex = widgetIndex ?? localWidgetIndex;
  const emailUnread = (state.emailMessages || []).filter((m) => !m.read).length;

  return (
    <div className="px-5">
      <div className="mt-4 rounded-[28px] overflow-hidden shadow-2xl bg-white/35 backdrop-blur">
        <div className="relative">
          <img
            src={ASSETS.widgets[displayedWidgetIndex]}
            alt=""
            className="block w-full -mt-3"
          />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-4 gap-x-4 gap-y-6">
        {icons.map((it) => {
          if (it.isSettings) {
            return (
              <button
                key={String(it.key)}
                className="flex flex-col items-center gap-2 active:scale-[0.98] transition"
                onClick={onGoSettings}
              >
                <div className="relative">
                  <div className="w-[64px] h-[64px] rounded-[18px] shadow-2xl bg-white/45 backdrop-blur overflow-hidden">
                    <img
                      src={ASSETS.icons.settings}
                      alt="Settings"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                <div className="text-sm text-zinc-900/80 font-medium">
                  {it.label}
                </div>
              </button>
            );
          }

          if ((it.key as string) === "tickets") {
            return (
              <button
                key={String(it.key)}
                className="flex flex-col items-center gap-2 active:scale-[0.98] transition"
                onClick={() => onGoTickets && onGoTickets()}
              >
                <div className="relative">
                  <div className="w-[64px] h-[64px] rounded-[18px] shadow-2xl bg-white/45 backdrop-blur overflow-hidden">
                    <img
                      src={ASSETS.icons.tickets}
                      alt="Tickets"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                <div className="text-sm text-zinc-900/80 font-medium">
                  {it.label}
                </div>
              </button>
            );
          }

          if ((it.key as string) === "game") {
            return (
              <button
                key={String(it.key)}
                className="flex flex-col items-center gap-2 active:scale-[0.98] transition"
                onClick={() => {
                  // Open Shortcut (runs a Shortcut named "app")
                  const scheme = "shortcuts://run-shortcut?name=app";

                  try {
                    window.location.href = scheme;
                  } catch {
                    try {
                      window.open(scheme, "_blank");
                    } catch {}
                  }
                }}
              >
                <div className="relative">
                  <div className="w-[64px] h-[64px] rounded-[18px] shadow-2xl bg-white/45 backdrop-blur overflow-hidden">
                    <img
                      src={ASSETS.icons.game}
                      alt="Hello Kitty Racing Adventures"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                <div className="text-sm text-zinc-900/80 font-medium">
                  {it.label}
                </div>
              </button>
            );
          }

          if ((it.key as string) === "sidequest") {
            return (
              <button
                key={String(it.key)}
                className="flex flex-col items-center gap-2 active:scale-[0.98] transition"
                onClick={() => {
                  if (onOpenSidequest) onOpenSidequest();
                }}
              >
                <div className="relative">
                  <div className="w-[64px] h-[64px] rounded-[18px] shadow-2xl bg-white/45 backdrop-blur overflow-hidden">
                    <img
                      src={ASSETS.icons.sidequest}
                      alt="Sidequest"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {!sidequestUnlocked && (
                    <div className="absolute inset-0 rounded-[18px] bg-black/20 flex items-center justify-center">
                      <LockGlyph />
                    </div>
                  )}
                </div>
                <div className="text-sm text-zinc-900/80 font-medium">
                  {it.label}
                </div>
              </button>
            );
          }

          if ((it.key as string) === "email") {
            return (
              <button
                key={String(it.key)}
                className="flex flex-col items-center gap-2 active:scale-[0.98] transition"
                onClick={() => {
                  if (typeof onGoEmail === "function") onGoEmail();
                }}
              >
                <div className="relative">
                  <div className="w-[64px] h-[64px] rounded-[18px] shadow-2xl bg-white/45 backdrop-blur overflow-hidden">
                    <img
                      src={ASSETS.icons.email}
                      alt="Email"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {emailUnread > 0 && (
                    <div className="absolute -top-1 -right-1 flex items-center justify-center min-w-[22px] h-6 px-1.5 rounded-full bg-red-500 text-white text-xs font-semibold">
                      {emailUnread > 9 ? "9+" : String(emailUnread)}
                    </div>
                  )}
                </div>
                <div className="text-sm text-zinc-900/80 font-medium">
                  {it.label}
                </div>
              </button>
            );
          }

          if ((it.key as string) === "editor") {
            return (
              <button
                key={String(it.key)}
                className="flex flex-col items-center gap-2 active:scale-[0.98] transition"
                onClick={() => onOpenEditor && onOpenEditor()}
              >
                <div className="relative">
                  <div className="w-[64px] h-[64px] rounded-[18px] shadow-2xl bg-white/45 backdrop-blur overflow-hidden">
                    <img
                      src={ASSETS.icons.editor}
                      alt="Editor"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                <div className="text-sm text-zinc-900/80 font-medium">
                  {it.label}
                </div>
              </button>
            );
          }

          const key = it.key as UnlockKey;
          const locked =
            !state.unlocked[key] ||
            (memoryMode && key !== "memories" && key !== "export");
          const disabled = memoryMode && key !== "memories" && key !== "export";
          const used =
            (key === "checkIn" && !!state.checkInAt) ||
            (key === "checkOut" && !!state.checkOutAt);
          const visuallyLocked = locked || used;
          return (
            <button
              key={String(it.key)}
              className="flex flex-col items-center gap-2 active:scale-[0.98] transition"
              onClick={() => onTapIcon(key)}
              disabled={disabled || used}
            >
              <div
                className={classNames(
                  "relative",
                  visuallyLocked && "opacity-60",
                )}
              >
                <div className="w-[64px] h-[64px] rounded-[18px] shadow-2xl bg-white/45 backdrop-blur overflow-hidden">
                  <img
                    src={ASSETS.icons[String(key)]}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                </div>
                {locked && !used && (
                  <div className="absolute inset-0 rounded-[18px] bg-black/20 flex items-center justify-center">
                    <LockGlyph />
                  </div>
                )}
              </div>
              <div className="text-sm text-zinc-900/80 font-medium">
                {it.label}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
