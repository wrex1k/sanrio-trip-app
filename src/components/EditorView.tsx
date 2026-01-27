import React, { useRef, useEffect, useState } from "react";
import { useNavigation } from "../navigation/navigation";
import useGlobalSwipe from "../utils/useGlobalSwipe";

function Slot({
  placeholder,
  value,
  onChange,
}: {
  placeholder: string;
  value?: string;
  onChange: (v: string) => void;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (ref.current) {
      // Only set innerText when value changes (restore from storage)
      const cur = ref.current.innerText || "";
      if ((value || "") !== cur) ref.current.innerText = value || "";
    }
  }, [value]);

  return (
    <span
      tabIndex={0}
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      onInput={() => onChange(ref.current?.innerText ?? "")}
      data-placeholder={placeholder}
      className="relative inline-block min-w-[4ch] px-2 mx-1 rounded-md bg-white/10 text-white outline-none focus:bg-white/20 empty:before:content-[attr(data-placeholder)] empty:before:text-white/40 text-lg"
    />
  );
}

export default function EditorView() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const nav = useNavigation();
  const { swipeDx, swipeActive, swipeAnimating } = useGlobalSwipe(nav);
  
  const LS_EDITOR = "sanrio_editor_draft_v1";
  const [slots, setSlots] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(LS_EDITOR);
      if (raw) return JSON.parse(raw) as string[];
    } catch {}
    return ["", "", "", "", "", "", ""];
  });

  useEffect(() => {
    try {
      localStorage.setItem(LS_EDITOR, JSON.stringify(slots));
    } catch {}
  }, [slots]);

  const setCaretToEnd = (el: HTMLElement) => {
    try {
      el.focus();
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    } catch {}
  };

  const focusFirstSlot = () => {
    const el = containerRef.current?.querySelector(
      "span[contenteditable]",
    ) as HTMLElement | null;
    if (el) setCaretToEnd(el);
  };

  const contentStyle: React.CSSProperties = (() => {
    if (!swipeActive && !swipeAnimating) return {};
    const w = typeof window !== "undefined" ? window.innerWidth : 375;
    const progress = Math.min(1, swipeDx / w);
    const scale = 1 - progress * 0.02;
    return {
      transform: `translateX(${swipeDx}px) scale(${scale})`,
      transition: swipeAnimating ? "transform 200ms ease-out" : "none",
    } as React.CSSProperties;
  })();

  return (
    <div className="fixed inset-0 z-50 bg-black/40">
      {/* safe-area top spacer */}
      <div className="h-[env(safe-area-inset-top)] bg-black/40" />

      {/* Vertically centered scroll container */}
      <div
        className="h-[calc(100vh-env(safe-area-inset-top))] overflow-y-auto"
        style={{ touchAction: "pan-y" }}
      >
        <div className="min-h-[calc(100vh-env(safe-area-inset-top))] px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+24px)] flex items-center justify-center">
          {/* Editor card */}
          <div
            ref={containerRef}
            onClick={(e) => {
              const slot = (e.target as HTMLElement).closest(
                "span[contenteditable]",
              );
              if (!slot) focusFirstSlot();
            }}
            style={contentStyle}
            className="w-full max-w-lg rounded-2xl backdrop-blur-2xl p-6 text-white shadow-xl transition-transform duration-150 ease-out focus-within:scale-105"
          >
            <p className="leading-relaxed text-lg">
              Dnes cestujem do
              <Slot
                placeholder="miesto"
                value={slots[0]}
                onChange={(v) =>
                  setSlots((s) => {
                    const n = [...s];
                    n[0] = v;
                    return n;
                  })
                }
              />
              , lebo
              <Slot
                placeholder="dôvod"
                value={slots[1]}
                onChange={(v) =>
                  setSlots((s) => {
                    const n = [...s];
                    n[1] = v;
                    return n;
                  })
                }
              />
              . V mojom batohu je
              <Slot
                placeholder="vec"
                value={slots[2]}
                onChange={(v) =>
                  setSlots((s) => {
                    const n = [...s];
                    n[2] = v;
                    return n;
                  })
                }
              />
              a najviac sa bojím
              <Slot
                placeholder="niečo smiešne"
                value={slots[3]}
                onChange={(v) =>
                  setSlots((s) => {
                    const n = [...s];
                    n[3] = v;
                    return n;
                  })
                }
              />
              .
            </p>

            <p className="mt-4 leading-relaxed text-lg">
              Hello Kitty by mi poradila
              <Slot
                placeholder="sloveso"
                value={slots[4]}
                onChange={(v) =>
                  setSlots((s) => {
                    const n = [...s];
                    n[4] = v;
                    return n;
                  })
                }
              />
              a dala by mi
              <Slot
                placeholder="jedlo / nápoj"
                value={slots[5]}
                onChange={(v) =>
                  setSlots((s) => {
                    const n = [...s];
                    n[5] = v;
                    return n;
                  })
                }
              />
              .
            </p>

            <p className="mt-4 leading-relaxed text-lg">
              Keď dorazím, prvé čo spravím je
              <Slot
                placeholder="sloveso"
                value={slots[6]}
                onChange={(v) =>
                  setSlots((s) => {
                    const n = [...s];
                    n[6] = v;
                    return n;
                  })
                }
              />
              .
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
