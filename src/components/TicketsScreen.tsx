import React, { useRef } from "react";
import { WALLPAPERS } from "../shared";

export default function TicketsScreen({
  openPreview,
  confirmedTickets,
  onConfirmTicket,
}: {
  openPreview: (blobUrl: string, id: string) => void;
  confirmedTickets: Record<number, boolean>;
  onConfirmTicket: (idx: number, title?: string) => void;
}) {
  const tickets = [
    { title: "Leopoldov - Šurany", img: "/assets/tickets/ticket1.jpg" },
    { title: "Šurany - Banská Bystrica", img: "/assets/tickets/ticket2.jpg" },
    { title: "Banská Bystrica - Brezno", img: "/assets/tickets/ticket3.jpg" },
  ];

  const confirmTicket = (idx: number, title?: string) => {
    try {
      if (confirmedTickets?.[idx]) return;
      onConfirmTicket(idx, title);
    } catch {}
  };

  const pointerRef = useRef<{ startX: number; startY: number; startTime: number }>({
    startX: 0,
    startY: 0,
    startTime: 0,
  });

  const lastTouchRef = useRef<number>(0);

  return (
    <div className="px-5 py-4">
      <div className="mt-2 grid grid-cols-1 gap-4">
        {tickets.map((ticket, i) => (
          <div
            key={i}
            className="rounded-xl overflow-hidden shadow-2xl bg-white/40 backdrop-blur p-3 text-left"
          >
            <div
              className="cursor-pointer"
              onTouchStart={(e) => {
                const touch = e.touches[0];
                const r = pointerRef.current;
                if (!touch) return;
                r.startX = touch.clientX;
                r.startY = touch.clientY;
                r.startTime = performance.now();
              }}
              onTouchEnd={(e) => {
                const touch = e.changedTouches?.[0];
                const r = pointerRef.current;
                if (!touch) return;

                const dx = Math.abs((touch.clientX || 0) - (r.startX || 0));
                const dy = Math.abs((touch.clientY || 0) - (r.startY || 0));
                const dt = performance.now() - (r.startTime || 0);

                if (dx < 12 && dy < 12 && dt < 500) {
                  lastTouchRef.current = performance.now();

                  const tryLoad = (src: string, fallback: string) => {
                    const img = new Image();
                    img.onload = () => openPreview(src, `ticket:${i}`);
                    img.onerror = () => openPreview(fallback, `ticket:${i}`);
                    img.src = src;
                  };

                  const fallback = WALLPAPERS[i + 3] || WALLPAPERS[0];
                  tryLoad(ticket.img, fallback);
                }

                r.startX = r.startY = r.startTime = 0;
              }}
              onMouseDown={(e) => {
                const r = pointerRef.current;

                // guard proti "ghost click" po touche
                if (performance.now() - lastTouchRef.current < 800) {
                  r.startX = r.startY = r.startTime = 0;
                  return;
                }

                r.startX = e.clientX;
                r.startY = e.clientY;
                r.startTime = performance.now();
              }}
              onMouseUp={(e) => {
                const r = pointerRef.current;

                const dx = Math.abs((e.clientX || 0) - (r.startX || 0));
                const dy = Math.abs((e.clientY || 0) - (r.startY || 0));
                const dt = performance.now() - (r.startTime || 0);

                if (dx < 6 && dy < 6 && dt < 500) {
                  openPreview(ticket.img, `ticket:${i}`);
                }

                r.startX = r.startY = r.startTime = 0;
              }}
            >
              <div className="flex items-center justify-between">
                <div className="font-semibold">{ticket.title}</div>

                <button
                  type="button"
                  disabled={!!confirmedTickets?.[i]}
                  aria-disabled={!!confirmedTickets?.[i]}
                  title={confirmedTickets?.[i] ? "Already confirmed" : "Confirm ticket"}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    confirmTicket(i, ticket.title);
                  }}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                  }}
                  onMouseUp={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                  }}
                  onTouchStart={(e) => e.stopPropagation()}
                  onTouchEnd={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    confirmTicket(i, ticket.title);
                  }}
                  className={
                    confirmedTickets?.[i]
                      ? "text-green-600 p-2 rounded-full opacity-80 cursor-default"
                      : "text-red-500 p-2 rounded-full hover:bg-red-100/60 active:scale-95"
                  }
                  aria-label={confirmedTickets?.[i] ? "Confirmed" : "Confirm ticket"}
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M20 6L9 17l-5-5"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
