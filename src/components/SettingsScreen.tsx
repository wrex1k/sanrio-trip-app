import React, { useEffect, useRef, useState } from "react";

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

/** Minimal “Material-like” inline icons */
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
  Map: (p: { className?: string }) => (
    <svg viewBox="0 0 24 24" fill="none" className={p.className}>
      <path
        d="M10 21 3.5 18.5V4.5L10 7l7-2.5 3.5 1.5v14L17 17.5 10 21Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M10 7v14M17 4.5v13"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  ),
  Compass: (p: { className?: string }) => (
    <svg viewBox="0 0 24 24" fill="none" className={p.className}>
      <path
        d="M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M14.7 9.3 13.4 13.4 9.3 14.7l1.3-4.1 4.1-1.3Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  ),
  News: (p: { className?: string }) => (
    <svg viewBox="0 0 24 24" fill="none" className={p.className}>
      <path
        d="M6 7h12v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M8 10h8M8 13h8M8 16h6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  ),
  Camera: (p: { className?: string }) => (
    <svg viewBox="0 0 24 24" fill="none" className={p.className}>
      <path
        d="M7 7h2l1-2h4l1 2h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  ),
  Controller: (p: { className?: string }) => (
    <svg viewBox="0 0 24 24" fill="none" className={p.className}>
      <path
        d="M8 12h8a4 4 0 0 1 4 4v2a2 2 0 0 1-3.3 1.5l-2.1-1.8H9.4l-2.1 1.8A2 2 0 0 1 4 18v-2a4 4 0 0 1 4-4Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M8.2 14.6h2.6M9.5 13.3v2.6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M16.6 14.2h.01M18 15.6h.01"
        stroke="currentColor"
        strokeWidth="2.8"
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
  onClose,
  onClearData,
}: {
  open: boolean;
  onClose: () => void;
  onClearData: () => void;
}) {
  if (!open) return null;

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const dragStartY = useRef<number | null>(null);
  const dragging = useRef(false);
  const [dragY, setDragY] = useState(0);

  useEffect(() => {
    setDragY(0);
    dragStartY.current = null;
    dragging.current = false;
  }, [open]);

  const onPointerDownSheet = (e: React.PointerEvent) => {
    const sc = scrollRef.current;
    if (sc && sc.scrollTop > 0) return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    dragStartY.current = e.clientY;
    dragging.current = true;
  };

  const onPointerMoveSheet = (e: React.PointerEvent) => {
    if (!dragging.current || dragStartY.current == null) return;
    const dy = e.clientY - dragStartY.current;
    if (dy <= 0) {
      setDragY(0);
      return;
    }
    const resisted = dy > 180 ? 180 + (dy - 180) * 0.22 : dy;
    setDragY(resisted);
    e.preventDefault();
  };

  const onPointerUpSheet = (e: React.PointerEvent) => {
    try {
      (e.currentTarget as Element).releasePointerCapture?.(e.pointerId);
    } catch {}
    dragging.current = false;
    const shouldClose = dragY > 120;
    if (shouldClose) {
      setDragY(window.innerHeight);
      window.setTimeout(() => onClose(), 160);
      return;
    }
    setDragY(0);
  };

  const groups: Group[] = [
    {
      rows: [
        { title: "General", icon: <I.Gear />, iconBg: "bg-[#8e8e93]" },
        { title: "Privacy", icon: <I.Hand />, iconBg: "bg-[#8e8e93]" },
      ],
    },
    {
      rows: [
        { title: "iCloud", icon: <I.Cloud />, iconBg: "bg-[#0a84ff]" },
        { title: "Maps", icon: <I.Map />, iconBg: "bg-[#32d74b]" },
        { title: "Safari", icon: <I.Compass />, iconBg: "bg-[#0a84ff]" },
        { title: "News", icon: <I.News />, iconBg: "bg-[#ff3b30]" },
        {
          title: "Photos & Camera",
          icon: <I.Camera />,
          iconBg: "bg-[#ffcc00]",
        },
        {
          title: "Game Center",
          icon: <I.Controller />,
          iconBg: "bg-[#8e8e93]",
        },
      ],
    },
    {
      rows: [
        {
          title: "Clear App Data",
          icon: <I.Trash />,
          iconBg: "bg-[#ff3b30]",
          onClick: onClearData,
        },
      ],
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black">
      {/* Safe area top */}
      <div className="h-[env(safe-area-inset-top)] bg-black" />

      {/* iOS-like nav bar */}
      <div className="sticky top-0 z-10 border-b border-white/10 bg-[#111113]/95 backdrop-blur">
        <div className="relative flex h-12 items-center justify-center px-3">
          <div className="text-[17px] font-semibold text-white">Settings</div>
        </div>
      </div>

      {/* Scroll area */}
      <div
        ref={scrollRef}
        onPointerDown={onPointerDownSheet}
        onPointerMove={onPointerMoveSheet}
        onPointerUp={onPointerUpSheet}
        onPointerCancel={onPointerUpSheet}
        className="h-[calc(100vh-48px-env(safe-area-inset-top))] overflow-y-auto bg-black pb-[calc(env(safe-area-inset-bottom)+24px)] pt-3"
        style={{
          transform: `translateY(${dragY}px)`,
          transition: dragging.current ? "none" : "transform 160ms ease-out",
        }}
      >
        {/* Big title (iOS Settings style) */}
        <div className="px-4 pb-3">
          <div className="text-[34px] leading-[40px] font-bold text-white">
            Settings
          </div>
        </div>

        {/* Groups */}
        <div className="space-y-6">
          {groups.map((g, gi) => (
            <div
              key={gi}
              className="mx-4 overflow-hidden rounded-[14px] bg-[#1c1c1e]"
            >
              {g.rows.map((row, ri) => (
                <button
                  key={`${row.title}-${ri}`}
                  onClick={row.onClick}
                  className="relative w-full text-left active:bg-white/5"
                >
                  {/* iOS inset separator */}
                  {ri !== 0 && (
                    <div className="absolute left-4 right-0 top-0 h-px bg-white/10" />
                  )}

                  <div className="flex items-center gap-3 px-4 py-[12px]">
                    <IconTile bg={row.iconBg}>{row.icon}</IconTile>

                    <div className="flex-1">
                      <div className="text-[16px] text-white">{row.title}</div>
                    </div>

                    <div className="flex items-center gap-2">
                      {row.rightText && (
                        <div className="text-[15px] text-[#8e8e93]">
                          {row.rightText}
                        </div>
                      )}
                      <div className="text-[#8e8e93] text-[18px] leading-none">
                        ›
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ))}
        </div>

        <div className="h-6" />
      </div>
    </div>
  );
}
