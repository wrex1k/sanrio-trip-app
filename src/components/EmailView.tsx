import React, { useRef } from "react";

export default function EmailView({
  open,
  onClose,
  swipeDx,
  swipeActive,
  swipeAnimating,
  messages,
  onMarkCompleted,
}: {
  open: boolean;
  onClose: () => void;
  swipeDx?: number;
  swipeActive?: boolean;
  swipeAnimating?: boolean;
  messages?: Array<{
    id: string;
    at: number;
    subject: string;
    body: string;
    read?: boolean;
  }>;
  onMarkCompleted?: (id: string) => void;
}) {
  if (!open) return null;

  const scrollRef = useRef<HTMLDivElement | null>(null);

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-2xl">
      <div className="h-[env(safe-area-inset-top)] bg-black/40" />

      <div
        style={{
          transform:
            (swipeActive || swipeAnimating) && typeof swipeDx === "number"
              ? `translateX(${swipeDx}px)`
              : undefined,
          transition: swipeAnimating ? "transform 200ms ease-out" : "none",
        }}
      >
        <div
          ref={scrollRef}
          className="h-[calc(100vh-48px-env(safe-area-inset-top))] overflow-y-auto bg-transparent pb-[calc(env(safe-area-inset-bottom)+24px)] pt-3"
          style={{ touchAction: "pan-y" }}
        >
          <div className="mx-4 mt-6 mb-4">
            <div className="w-full rounded-[14px] bg-white/6 backdrop-blur-sm p-4 text-left">
              {!messages || messages.length === 0 ? (
                <div className="mt-4 text-sm text-white/70">no messages</div>
              ) : (
                <div className="space-y-3">
                  {messages.map((m) => (
                    <div key={m.id} className="rounded-md bg-white/4 p-3">
                      <div className="text-lg font-semibold text-white">
                        {m.subject === "Nová úloha"
                          ? "Predmet: Hlavná úloha"
                          : m.subject}
                      </div>
                      <div className="text-xs text-white/60 mt-1">
                        {new Date(m.at).toLocaleString()}
                      </div>
                      <div className="mt-3 text-base text-white/70">
                        {m.body}
                      </div>
                      <button
                        type="button"
                        onClick={() => onMarkCompleted?.(m.id)}
                        className="mt-3 w-full rounded-xl bg-emerald-500/90 py-2 text-sm font-semibold text-white"
                      >
                        Mark completed
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="h-6" />
        </div>
      </div>
    </div>
  );
}
