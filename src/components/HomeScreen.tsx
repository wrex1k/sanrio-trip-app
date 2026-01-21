import React from "react";
import classNames from "../utils/classNames";
import { AppState, UnlockKey } from "../shared";
import LockGlyph from "./LockGlyph";

export default function HomeScreen({
  state,
  tripActive,
  memoryMode,
  onTapIcon,
  onAddMoment,
  onGoMemories,
  onGoSettings,
}: {
  state: AppState;
  tripActive: boolean;
  memoryMode: boolean;
  onTapIcon: (k: UnlockKey) => void;
  onAddMoment: () => void;
  onGoMemories: () => void;
  onGoSettings: () => void;
}) {
  const icons: Array<{
    key: UnlockKey | "settings";
    label: string;
    isSettings?: boolean;
  }> = [
    { key: "camera", label: "Camera" },
    { key: "gallery", label: "Gallery" },
    { key: "checkIn", label: "Check-in" },
    { key: "checkOut", label: "Check-out" },
    { key: "memories", label: "Memories" },
    { key: "export", label: "Export" },
    { key: "settings", label: "Settings", isSettings: true },
  ];

  return (
    <div className="px-5">
      <div className="mt-4 rounded-[28px] overflow-hidden shadow-2xl bg-white/35 backdrop-blur">
        <div className="relative">
          <img src={"/assets/widgets/widget.png"} alt="" />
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
                      src={"/assets/icons/Settings.png"}
                      alt="Settings"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                <div className="text-[12px] text-zinc-900/80 font-medium">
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
          return (
            <button
              key={String(it.key)}
              className="flex flex-col items-center gap-2 active:scale-[0.98] transition"
              onClick={() => onTapIcon(key)}
              disabled={disabled}
            >
              <div className={classNames("relative", locked && "opacity-60")}>
                <div className="w-[64px] h-[64px] rounded-[18px] shadow-2xl bg-white/45 backdrop-blur overflow-hidden">
                  <img
                    src={`/assets/icons/${String(key[0]).toUpperCase() + String(key).slice(1)}.png`}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                </div>
                {locked && (
                  <div className="absolute inset-0 rounded-[18px] bg-black/20 flex items-center justify-center">
                    <LockGlyph />
                  </div>
                )}
              </div>
              <div className="text-[12px] text-zinc-900/80 font-medium">
                {it.label}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
