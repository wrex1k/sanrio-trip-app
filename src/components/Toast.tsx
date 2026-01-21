import React from "react";

export default function Toast({
  text,
  offset = 90,
}: {
  text: string;
  offset?: number;
}) {
  return (
    <div
      className="fixed z-50 left-1/2 -translate-x-1/2 animate-[fadeIn_0.2s_ease-out]"
      style={{ bottom: `calc(env(safe-area-inset-bottom) + ${offset}px)` }}
    >
      <div className="rounded-full bg-zinc-900/90 text-white text-sm px-4 py-2 shadow-lg backdrop-blur">
        {text}
      </div>
    </div>
  );
}
