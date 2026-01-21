import React from "react";

export default function Toast({ text }: { text: string }) {
  return (
    <div className="fixed z-50 left-1/2 -translate-x-1/2 bottom-[calc(env(safe-area-inset-bottom)+90px)] animate-[fadeIn_0.2s_ease-out]">
      <div className="rounded-full bg-zinc-900/90 text-white text-sm px-4 py-2 shadow-lg backdrop-blur">
        {text}
      </div>
    </div>
  );
}
