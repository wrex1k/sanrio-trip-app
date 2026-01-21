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
    { key: "camera", label: "Camera" },
    { key: "gallery", label: "Gallery" },
    { key: "memories", label: "Memories" },
    { key: "export", label: "Export" },
  ];

  return (
    <div className="fixed left-0 right-0 bottom-[calc(env(safe-area-inset-bottom)+14px)] z-30 px-5">
      <div className="mx-auto max-w-md rounded-[30px] bg-black/40 backdrop-blur-2xl shadow-2xl px-4 py-3">
        <div className="flex items-center justify-center">
          <div className="flex items-center gap-4">
            {items.map((it) => {
              const locked =
                !unlocked[it.key] ||
                (memoryMode && it.key !== "memories" && it.key !== "export");
              const disabled =
                memoryMode && it.key !== "memories" && it.key !== "export";
              return (
                <button
                  key={it.key}
                  className={classNames(
                    "relative w-16 h-16 rounded-[22px] overflow-hidden shadow bg-white/55 active:scale-[0.98] transition",
                    locked && "opacity-60",
                  )}
                  onClick={() => onTap(it.key)}
                  disabled={disabled}
                >
                  <img
                    src={ASSETS.icons[it.key]}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                  {locked && (
                    <div className="absolute inset-0 bg-black/15 flex items-center justify-center">
                      <LockGlyph />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
