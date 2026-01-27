import React from "react";
import { UnlockKey } from "../shared";
import LockGlyph from "./LockGlyph";

function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}

const ASSETS = {
  icons: {
    camera: "/assets/icons/Camera.png",
    gallery: "/assets/icons/Photos.png",
    memories: "/assets/icons/Notes.png",
    export: "/assets/icons/Files.png",
    tickets: "/assets/icons/Tickets.png",
    settings: "/assets/icons/Settings.png",
  } as Record<string, string>,
};

export default function Dock({
  unlocked,
  onTap,
  active,
  onHome,
  memoryMode,
}: {
  unlocked: Record<UnlockKey, boolean>;
  onTap: (k: UnlockKey) => void;
  active: string;
  onHome: () => void;
  memoryMode: boolean;
}) {
  const items: Array<{ key: UnlockKey; label: string }> = [
    { key: "camera" as UnlockKey, label: "Camera" },
    { key: "gallery" as UnlockKey, label: "Gallery" },
    { key: "tickets" as UnlockKey, label: "Tickets" },
    { key: "settings" as UnlockKey, label: "Settings" },
  ] as Array<{ key: UnlockKey; label: string }>;

  // Visible is all items — show locked items too. Visual lock overlay will
  // indicate locked state while the tap handler still lets the app open
  // the password flow when appropriate.
  const visible = items as Array<{ key: UnlockKey; label: string }>;

  return (
    <div className="fixed left-0 right-0 bottom-[calc(env(safe-area-inset-bottom)+14px)] z-30 px-5">
      <div className="mx-auto max-w-md rounded-[30px] bg-black/40 backdrop-blur-2xl shadow-2xl px-4 py-3">
        <div className="flex items-center justify-center">
          <div className="flex items-center gap-4">
            {visible.map((it) => {
              const disabled =
                memoryMode && it.key !== "memories" && it.key !== "export";
              return (
                <button
                  key={it.key}
                  className={classNames(
                    "relative w-16 h-16 rounded-[22px] overflow-hidden shadow bg-white/55 active:scale-[0.98] transition",
                  )}
                  onClick={() => onTap(it.key)}
                  disabled={disabled}
                >
                  <img
                    src={ASSETS.icons[it.key]}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover"
                    aria-hidden
                  />
                  {/* show lock overlay when the item isn't unlocked */}
                  {!unlocked[it.key as UnlockKey] &&
                  it.key !== ("settings" as UnlockKey) ? (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/30 rounded-[22px]">
                      <div className="w-10 h-10 flex items-center justify-center">
                        <LockGlyph />
                      </div>
                    </div>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
