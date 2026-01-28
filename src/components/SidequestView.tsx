import React, { useMemo, useRef, useState, useEffect } from "react";
import { useNavigation } from "../navigation/navigation";
import useGlobalSwipe from "../utils/useGlobalSwipe";

type Sidequest = {
  id: number;
  description: string;
  completed: boolean;
};

const SIDEQUESTS: Sidequest[] = [
  { id: 1, description: "Nájdi niečo ružové a sprav fotku.", completed: false },
  {
    id: 2,
    description: "Sprav na 20 sekúnd sochu a ani sa nepohni.",
    completed: false,
  },
  {
    id: 3,
    description:
      "Vymysli krátky pozdrav, ktorý by použila kitty, a použi ho raz na verejnosti.",
    completed: false,
  },
  {
    id: 4,
    description:
      "Vymysli vetu v úplne vymyslenom jazyku a povedz jej preklad osobe, s ktorou si.",
    completed: false,
  },
  {
    id: 5,
    description:
      "Vyber náhodné slovo z nápisu okolo a urob z neho názov novej pesničky alebo filmu.",
    completed: false,
  },
  {
    id: 6,
    description:
      "Skús 3 minúty komunikovať v obchode len gestami s osobou popri tebe.",
    completed: false,
  },
  {
    id: 7,
    description:
      "Nájdi niečo, čo sa rýmuje s “kitty” a ukáž to osobe vedľa teba.",
    completed: false,
  },
  {
    id: 8,
    description: "Nasledujúcich 5 minút hovor len v otázkach.",
    completed: false,
  },
  {
    id: 9,
    description: "Povedz 3 veci, ktoré by Hello Kitty nikdy neurobila.",
    completed: false,
  },
  { id: 10, description: "Choď 20 krokov dozadu.", completed: false },
  {
    id: 11,
    description: "Zober banán a postirelaj ľudí naokolo so zvučkou „piu piu“.",
    completed: false,
  },
  {
    id: 12,
    description:
      "Opýtaj sa predavačky, kde nájdeš produkt, pri ktorom práve stojí.",
    completed: false,
  },
  { id: 13, description: "Zakývaj vodičovi autobusu.", completed: false },
  {
    id: 14,
    description: "Polep brezno hello kitty nalepkami.",
    completed: false,
  },
];

export default function SidequestView({
  onComplete,
}: {
  onComplete?: (desc: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const nav = useNavigation();
  const { swipeDx, swipeActive, swipeAnimating } = useGlobalSwipe(nav);

  const STORAGE_KEY = "sanrio_sidequests_v1";

  const initialData = (() => {
    try {
      const raw =
        typeof window !== "undefined"
          ? localStorage.getItem(STORAGE_KEY)
          : null;
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.quests)) {
          return {
            quests: parsed.quests as Sidequest[],
            selectedId:
              typeof parsed.selectedId === "number" ? parsed.selectedId : null,
          };
        }
      }
    } catch {}
    return { quests: SIDEQUESTS, selectedId: null };
  })();

  const [quests, setQuests] = useState<Sidequest[]>(initialData.quests);
  const [selectedId, setSelectedId] = useState<number | null>(
    initialData.selectedId,
  );
  const [justCompleted, setJustCompleted] = useState<string | null>(null);

  const available = useMemo(() => quests.filter((q) => !q.completed), [quests]);
  const selected = quests.find((q) => q.id === selectedId) ?? null;

  const contentStyle: React.CSSProperties = (() => {
    if (!swipeActive && !swipeAnimating) return {};
    const w = typeof window !== "undefined" ? window.innerWidth : 375;
    const progress = Math.min(1, swipeDx / w);
    const scale = 1 - progress * 0.02;
    return {
      transform: `translateX(${swipeDx}px) scale(${scale})`,
      transition: swipeAnimating ? "transform 200ms ease-out" : "none",
    };
  })();

  const draw = () => {
    if (available.length === 0) return;
    // clear recent-completed placeholder when drawing a new quest
    setJustCompleted(null);
    const random = available[Math.floor(Math.random() * available.length)];
    setSelectedId(random.id);
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ quests, selectedId: random.id }),
      );
    } catch {}
  };

  // Persist quests + selected id so drawn quest survives close/refresh
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ quests, selectedId }));
    } catch {}
  }, [quests, selectedId]);

  const markCompleted = () => {
    if (!selected) return;
    const updated = quests.map((q) =>
      q.id === selected.id ? { ...q, completed: true } : q,
    );
    // persist immediately so state survives the modal close
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ quests: updated, selectedId: null }),
      );
    } catch {}
    setQuests(updated);
    setSelectedId(null);
    setJustCompleted(selected.description);
    // notify parent that a quest was completed (parent will close modal and show toast)
    try {
      if (onComplete) onComplete(selected.description);
    } catch {}
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40">
      <div className="h-[env(safe-area-inset-top)] bg-black/40" />

      <div
        className="h-[calc(100vh-env(safe-area-inset-top))] overflow-y-auto"
        style={{ touchAction: "pan-y" }}
      >
        <div className="min-h-[calc(100vh-env(safe-area-inset-top))] px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+24px)] flex items-center justify-center">
          <div
            ref={containerRef}
            style={contentStyle}
            className="w-full max-w-lg rounded-2xl backdrop-blur-2xl p-6 text-white shadow-xl"
          >
            <div className="text-lg font-semibold mb-4 text-center">
              Sidequest
            </div>

            <div className="mb-6 rounded-xl bg-black/30 backdrop-blur-2xl p-4 text-center">
              {justCompleted ? (
                <div className="text-base font-medium text-emerald-300">
                  Completed: {justCompleted}
                </div>
              ) : selected ? (
                <div className="text-base font-medium">
                  {selected.description}
                </div>
              ) : (
                <div className="text-m text-white/70">
                  Tap "Draw" to receive a sidequest!
                </div>
              )}
            </div>

            <div className="flex gap-3">
              <button
                onClick={draw}
                disabled={available.length === 0}
                className="flex-1 rounded-xl bg-white text-black py-3 text-sm font-semibold disabled:opacity-50"
              >
                Draw
              </button>

              <button
                onClick={markCompleted}
                disabled={!selected}
                className="flex-1 rounded-xl bg-emerald-500/80 py-3 text-sm font-semibold disabled:opacity-50"
              >
                Mark completed
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
