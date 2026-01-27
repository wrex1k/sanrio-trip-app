import React, { useRef } from "react";

type Row = {
  title: string;
  icon: React.ReactNode;
  iconBg: string; // e.g. "bg-[#0a84ff]"
  rightText?: string;
  onClick?: () => void;
};

type Group = {
  rows: Row[];
};

function IconTile({ bg, children }: { bg: string; children: React.ReactNode }) {
  return (
    <div
      className={[
        "flex h-[28px] w-[28px] items-center justify-center",
        "rounded-[6px] text-white",
        bg,
      ].join(" ")}
    >
      <div className="h-[18px] w-[18px] [&>svg]:h-[18px] [&>svg]:w-[18px]">
        {children}
      </div>
    </div>
  );
}

const I = {
  Gear: (p: { className?: string }) => (
    <svg viewBox="0 0 24 24" fill="none" className={p.className}>
      <path
        d="M12 15.6a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2Z"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M19.4 13.5v-3l-2.1-.8c-.2-.6-.5-1.2-.9-1.7l1-2-2.1-2.1-2 1c-.5-.4-1.1-.7-1.7-.9L10.5 2.6h-3l-.8 2.1c-.6.2-1.2.5-1.7.9l-2-1L1 6.7l1 2c-.4.5-.7 1.1-.9 1.7L.6 10.5v3l2.1.8c.2.6.5 1.2.9 1.7l-1 2L4.7 21l2-1c.5.4 1.1.7 1.7.9l.8 2.1h3l.8-2.1c.6-.2 1.2-.5 1.7-.9l2 1 2.1-2.1-1-2c.4-.5.7-1.1.9-1.7l2.1-.8Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        opacity="0.95"
      />
    </svg>
  ),
  Hand: (p: { className?: string }) => (
    <svg viewBox="0 0 24 24" fill="none" className={p.className}>
      <path
        d="M7.5 21c-1.6 0-2.9-1.3-2.9-2.9v-6.2c0-.9.7-1.6 1.6-1.6.6 0 1.1.3 1.4.8V6.3c0-.9.7-1.6 1.6-1.6S10.8 5.4 10.8 6.3v4.1V5.7c0-.9.7-1.6 1.6-1.6s1.6.7 1.6 1.6v4.7V6.8c0-.9.7-1.6 1.6-1.6s1.6.7 1.6 1.6v6.2c0 4.4-3.6 8-8 8H7.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  ),
  Cloud: (p: { className?: string }) => (
    <svg viewBox="0 0 24 24" fill="none" className={p.className}>
      <path
        d="M7.5 18.5h9.2a4 4 0 0 0 .6-8 5.5 5.5 0 0 0-10.7-1.6A3.8 3.8 0 0 0 7.5 18.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  ),
  Trash: (p: { className?: string }) => (
    <svg viewBox="0 0 24 24" fill="none" className={p.className}>
      <path
        d="M6 7h12M10 7V5h4v2m-7 0 1 14h8l1-14"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
};

export default function SettingsScreen({
  open,
  onClose, // kept even if unused (you may wire it later)
  onClearData,
  onOpenAccount,
  swipeDx,
  swipeActive,
  swipeAnimating,
  stopWidget,
  onToggleStopWidget,
  bgIndex,
  setBgIndex,
  bgCount,
}: {
  open: boolean;
  onClose: () => void;
  onClearData: () => void;
  onOpenAccount?: () => void;
  swipeDx?: number;
  swipeActive?: boolean;
  swipeAnimating?: boolean;
  stopWidget?: boolean;
  onToggleStopWidget?: (v: boolean) => void;
  bgIndex?: number;
  setBgIndex?: React.Dispatch<React.SetStateAction<number>>;
  bgCount?: number;
}) {
  if (!open) return null;

  const scrollRef = useRef<HTMLDivElement | null>(null);
  // Header name is static to avoid focus/gesture conflicts
  const displayName = "Karinka 🌸";

  const groups: Group[] = [
    {
      rows: [
        { title: "Stop widget", icon: <I.Gear />, iconBg: "bg-[#8e8e93]" },
      ],
    },
    {
      rows: [
        {
          title: "Device",
          icon: <I.Hand />,
          iconBg: "bg-[#5ac8fa]",
          rightText: "iKitty 12 mini",
        },
        {
          title: "Operating system",
          icon: <I.Cloud />,
          iconBg: "bg-[#0a84ff]",
          rightText: "iPaw OS",
        },
      ],
    },
  ];

  const isStop = (stopWidget ?? false) as boolean;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-2xl">
      {/* Safe area top */}
      <div className="h-[env(safe-area-inset-top)] bg-black/40" />

      {/* Scroll area wrapper (receives horizontal swipe transform) */}
      <div
        style={{
          transform:
            (swipeActive || swipeAnimating) && typeof swipeDx === "number"
              ? `translateX(${swipeDx}px)`
              : undefined,
          transition: swipeAnimating ? "transform 200ms ease-out" : "none",
        }}
      >
        {/* Scroll area */}
        <div
          ref={scrollRef}
          className="h-[calc(100vh-48px-env(safe-area-inset-top))] overflow-y-auto bg-transparent pb-[calc(env(safe-area-inset-bottom)+24px)] pt-3"
          style={{
            touchAction: "pan-y",
          }}
        >
          {/* Account header */}
          <div className="mx-4 mt-6 mb-4">
            <button
              onClick={() => onOpenAccount?.()}
              className="w-full rounded-[14px] bg-white/6 backdrop-blur-sm p-4 flex items-center gap-4 active:scale-[0.995] transition-shadow shadow-md"
            >
              <div className="h-14 w-14 rounded-full bg-zinc-700 overflow-hidden flex-shrink-0 ring-1 ring-white/6">
                <img
                  src="/assets/profile/hello_kitty.png"
                  alt="Avatar"
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="flex-1 text-left">
                <div className="text-white font-semibold text-lg">
                  {displayName}
                </div>
                <div className="text-sm text-white/70 mt-0.5">
                  Apple Account, iCloud+, and more
                </div>
              </div>
            </button>
          </div>
          {/* Groups */}
          <div className="space-y-6">
            {groups.map((g, gi) => (
              <div
                key={gi}
                className="mx-4 overflow-hidden rounded-[14px] bg-[#1c1c1e]"
              >
                {g.rows.map((row, ri) => {
                  const isStopRow = row.title === "Stop widget";
                  const RowTag: any = isStopRow ? "div" : "button";

                  return (
                    <div key={`${gi}-${ri}`}>
                      <RowTag
                        onClick={!isStopRow ? row.onClick : undefined}
                        className="relative w-full text-left active:bg-white/5"
                        {...(!isStopRow ? { type: "button" } : {})}
                      >
                        {ri !== 0 && (
                          <div className="absolute left-4 right-0 top-0 h-px bg-white/10" />
                        )}

                        <div className="flex items-center gap-3 px-4 py-3">
                          <IconTile bg={row.iconBg}>{row.icon}</IconTile>

                          <div className="flex-1">
                            <div className="text-base text-white">
                              {row.title}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {row.rightText && (
                              <div className="text-base text-[#8e8e93]">
                                {row.rightText}
                              </div>
                            )}

                            {isStopRow ? (
                              <button
                                type="button"
                                onClick={() => onToggleStopWidget?.(!isStop)}
                                className="flex items-center"
                                aria-pressed={isStop}
                              >
                                <div
                                  className={[
                                    "w-12 h-7 rounded-full p-1",
                                    isStop ? "bg-[#34C759]" : "bg-white/10",
                                  ].join(" ")}
                                >
                                  <div
                                    className={
                                      "w-5 h-5 bg-white rounded-full transform transition-transform duration-200 " +
                                      (isStop
                                        ? "translate-x-5"
                                        : "translate-x-0")
                                    }
                                  />
                                </div>
                              </button>
                            ) : row.title === "Device" ||
                              row.title === "Operating system" ? null : (
                              <div className="text-[#8e8e93] text-base leading-none">
                                ›
                              </div>
                            )}
                          </div>
                        </div>
                      </RowTag>

                      {isStopRow && (
                        <div className="px-4 pb-3">
                          <div className="h-px bg-white/10" />
                          <div className="mt-3 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <IconTile bg="bg-[#0a84ff]">
                                <I.Cloud />
                              </IconTile>
                              <div className="text-base text-white">
                                Background
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  const count = bgCount ?? 2;
                                  const idx = (bgIndex ?? 0) - 1;
                                  const next = ((idx % count) + count) % count;
                                  setBgIndex?.(next);
                                }}
                                className="w-8 h-8 rounded-full bg-white/8 text-white flex items-center justify-center"
                                aria-label="Previous background"
                              >
                                ‹
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  const count = bgCount ?? 2;
                                  const idx = (bgIndex ?? 0) + 1;
                                  const next = idx % count;
                                  setBgIndex?.(next);
                                }}
                                className="w-8 h-8 rounded-full bg-white/8 text-white flex items-center justify-center"
                                aria-label="Next background"
                              >
                                ›
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Clear data */}
          <div className="mx-4 mt-6 overflow-hidden rounded-[14px] bg-[#1c1c1e]">
            <button
              type="button"
              onClick={onClearData}
              className="relative w-full text-left active:bg-white/5"
            >
              <div className="flex items-center gap-3 px-4 py-3">
                <IconTile bg="bg-[#ff3b30]">
                  <I.Trash />
                </IconTile>

                <div className="flex-1">
                  <div className="text-base text-white">Clear data</div>
                </div>
              </div>
            </button>
          </div>

          <div className="h-6" />
        </div>
      </div>
    </div>
  );
}
