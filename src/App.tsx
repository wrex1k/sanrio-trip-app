import React, { useEffect, useMemo, useRef, useState } from "react";
import JSZip from "jszip";

const RESET_PASS = "resetapp";
const CAMERA_PIN = "1234"; // TODO: change password
const TEXT_PASS = ["mymelody", "mymelody"]; // normalized comparison

const LS_KEY = "sanrio_trip_state_v2";

type UnlockKey =
  | "camera"
  | "gallery"
  | "checkIn"
  | "checkOut"
  | "memories"
  | "export";
type TripEventType = "checkin" | "photo" | "arrival" | "checkout";

type TripEvent = {
  type: TripEventType;
  at: number;
  note?: string;
  photoId?: string;
};

type AppState = {
  introDone: boolean;
  unlocked: Record<UnlockKey, boolean>;
  checkInAt: number | null;
  checkOutAt: number | null;
  tripEvents: TripEvent[];
  photoNotes: Record<string, string>; // photoId -> note (entered in Memories)
};

type PhotoRecord = {
  id: string;
  at: number;
  blob: Blob;
};

const defaultState: AppState = {
  introDone: false,
  unlocked: {
    camera: false,
    gallery: false,
    checkIn: true,
    checkOut: false,
    memories: false,
    export: false,
  },
  checkInAt: null,
  checkOutAt: null,
  tripEvents: [],
  photoNotes: {},
};

function normalizePass(s: string) {
  return s.trim().toLowerCase().replace(/\s+/g, "");
}

function formatTS(ts: number) {
  const d = new Date(ts);
  return d.toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatFilename(ts: number) {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, "0");
  const YYYY = d.getFullYear();
  const MM = pad(d.getMonth() + 1);
  const DD = pad(d.getDate());
  const HH = pad(d.getHours());
  const mm = pad(d.getMinutes());
  const ss = pad(d.getSeconds());
  return `${YYYY}-${MM}-${DD}_${HH}-${mm}-${ss}.jpg`;
}

function isPhoneWidth() {
  return window.innerWidth <= 520;
}

function haptic() {
  try {
    if (navigator.vibrate) navigator.vibrate(60);
  } catch {}
}

/**
 * localStorage
 */
function loadState(): AppState {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw);
    return {
      ...defaultState,
      ...parsed,
      unlocked: { ...defaultState.unlocked, ...(parsed.unlocked || {}) },
      tripEvents: Array.isArray(parsed.tripEvents) ? parsed.tripEvents : [],
      photoNotes: parsed.photoNotes || {},
    };
  } catch {
    return defaultState;
  }
}

function saveState(s: AppState) {
  localStorage.setItem(LS_KEY, JSON.stringify(s));
}

/**
 * IndexedDB photos
 */
const DB_NAME = "sanrio_trip_db";
const DB_VERSION = 1;
const STORE = "photos";

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbPutPhoto(rec: PhotoRecord) {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(rec);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

async function idbGetAllPhotos(): Promise<PhotoRecord[]> {
  const db = await openDB();
  const out = await new Promise<PhotoRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result as PhotoRecord[]);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return out.sort((a, b) => b.at - a.at);
}

async function idbGetPhoto(id: string): Promise<PhotoRecord | null> {
  const db = await openDB();
  const rec = await new Promise<PhotoRecord | null>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(id);
    req.onsuccess = () => resolve((req.result as PhotoRecord) || null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return rec;
}

async function idbDeletePhoto(id: string) {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

/**
 * UI primitives
 */
function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}

function BlurModal({
  open,
  title,
  children,
  onClose,
  disableOutsideClose,
  variant = "center",
}: {
  open: boolean;
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  disableOutsideClose?: boolean;
  variant?: "center" | "alert" | "actionsheet" | "form";
}) {
  if (!open) return null;

  const containerAlign =
    variant === "actionsheet"
      ? "items-end justify-center"
      : "items-center justify-center";

  const innerClass =
    variant === "alert"
      ? "relative w-full max-w-xs rounded-lg bg-white/95 shadow-lg p-4"
      : variant === "actionsheet"
        ? "relative w-full max-w-md rounded-t-[18px] bg-white/95 shadow-2xl p-3"
        : variant === "form"
          ? "relative w-full max-w-md rounded-[20px] bg-white/90 shadow-2xl overflow-hidden"
          : "relative w-full max-w-sm rounded-[28px] bg-white/75 backdrop-blur-xl shadow-2xl p-5";

  return (
    <div
      className={`fixed inset-0 z-50 flex ${containerAlign} px-5`}
      onMouseDown={(e) => {
        if (disableOutsideClose) return;
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />

      <div className={innerClass} role="dialog" aria-modal="true">
        {variant === "form" ? (
          <div>
            <div className="flex items-center justify-between px-4 py-3 border-b">
              <div className="text-sm font-semibold text-zinc-900">{title}</div>
              <button
                className="text-sm text-zinc-700 font-medium px-3 py-1 rounded-full hover:bg-zinc-100"
                onClick={onClose}
              >
                Done
              </button>
            </div>
            <div className="p-4">{children}</div>
          </div>
        ) : (
          <div>
            {variant === "alert" ? (
              <div className="mb-2 text-center font-semibold text-sm text-zinc-900">
                {title}
              </div>
            ) : (
              <div className="text-center font-semibold text-lg text-zinc-900">
                {title}
              </div>
            )}
            <div className={variant === "actionsheet" ? "mt-1" : "mt-4"}>
              {children}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Toast({ text }: { text: string }) {
  return (
    <div className="fixed z-50 left-1/2 -translate-x-1/2 bottom-[calc(env(safe-area-inset-bottom)+90px)]">
      <div className="rounded-full bg-zinc-900/75 text-white text-sm px-4 py-2 shadow-lg backdrop-blur">
        {text}
      </div>
    </div>
  );
}

/**
 * Asset paths (public/)
 */
const ASSETS = {
  wallpaper: "/assets/wallpapers/wall.jpg",
  widget: "/assets/widgets/widget.png",
  icons: {
    camera: "/assets/icons/Camera.png",
    gallery: "/assets/icons/Photos.png",
    checkIn: "/assets/icons/Calendar.png",
    checkOut: "/assets/icons/Clock.png",
    memories: "/assets/icons/Notes.png",
    export: "/assets/icons/Files.png",
    settings: "/assets/icons/Settings.png", // settings ikona
  } as Record<string, string>,
};

type Screen = "home" | "gallery" | "checkout" | "memories";

/**
 * MAIN APP
 */
export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [screen, setScreen] = useState<Screen>("home");
  // settings modal
  const [settingsOpen, setSettingsOpen] = useState(false);
  // reset modal (settings -> password -> reset app)
  const [resetOpen, setResetOpen] = useState(false);
  const [resetPw, setResetPw] = useState("");
  const [resetStatus, setResetStatus] = useState<"idle" | "ok" | "bad">("idle");
  const [resetShake, setResetShake] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const [isMobile, setIsMobile] = useState<boolean>(() => isPhoneWidth());

  // password modal
  const [pwOpen, setPwOpen] = useState(false);
  const [pwFor, setPwFor] = useState<UnlockKey | null>(null);
  const [pwValue, setPwValue] = useState("");
  const [pwStatus, setPwStatus] = useState<"idle" | "ok" | "bad">("idle");
  const [shake, setShake] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirm, setConfirm] = useState<{
    title: string;
    text?: string;
    onConfirm: () => void;
  } | null>(null);

  const [momentOpen, setMomentOpen] = useState(false);
  const [momentText, setMomentText] = useState("");

  const [photos, setPhotos] = useState<PhotoRecord[]>([]);
  const [preview, setPreview] = useState<{
    kind: "photo";
    id: string;
    blobUrl: string;
  } | null>(null);

  const tripActive = !!state.checkInAt && !state.checkOutAt;
  const memoryMode = !!state.checkOutAt;

  const showToast = (t: string) => {
    setToast(t);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(
      () => setToast(null),
      2000,
    ) as unknown as number;
  };

  const refreshPhotos = async () => {
    const all = await idbGetAllPhotos();
    setPhotos(all);
  };

  useEffect(() => {
    refreshPhotos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Intro auto screen
  const greetings = useMemo(
    () => [
      "Hello",
      "Ahoj",
      "Bonjour",
      "Ciao",
      "Hola",
      "こんにちは",
      "안녕하세요",
    ],
    [],
  );
  const [greetIdx, setGreetIdx] = useState(0);
  const [now, setNow] = useState<Date>(new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => {
    if (state.introDone) return;
    const id = window.setInterval(
      () => setGreetIdx((i) => (i + 1) % greetings.length),
      2000,
    );
    return () => window.clearInterval(id);
  }, [state.introDone, greetings.length]);

  const startIntro = () => {
    // Try to enter fullscreen on the user gesture (Start button). Some browsers
    // require a direct user interaction for the Fullscreen API to succeed.
    try {
      const el: any = document.documentElement;
      if (el.requestFullscreen) el.requestFullscreen();
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    } catch (e) {
      // ignore if not allowed
    }

    setState((s) => ({ ...s, introDone: true }));
  };

  const openPasswordFor = (key: UnlockKey) => {
    setPwFor(key);
    setPwValue("");
    setPwStatus("idle");
    setShake(false);
    setPwOpen(true);
  };

  const unlock = (key: UnlockKey) => {
    setState((s) => ({ ...s, unlocked: { ...s.unlocked, [key]: true } }));
  };

  const handlePasswordOK = () => {
    if (!pwFor) return;

    const v = normalizePass(pwValue);
    let ok = false;

    // MAIN PIN unlocks camera + gallery
    if (pwFor === "camera" || pwFor === "gallery") {
      ok = v === normalizePass(CAMERA_PIN);
    } else {
      // text password unlocks the icon you tapped (used for checkIn initially, or any future)
      ok = TEXT_PASS.includes(v);
    }

    if (!ok) {
      setPwStatus("bad");
      setShake(true);
      haptic();
      window.setTimeout(() => setShake(false), 450);
      return;
    }

    setPwStatus("ok");

    // apply unlock rules
    if (pwFor === "camera" || pwFor === "gallery") {
      unlock("camera");
      unlock("gallery");
      // also allow check-in without password? we keep as is; checkIn already true by default.
    } else if (pwFor === "checkIn") {
      unlock("checkIn");
    } else if (pwFor === "checkOut") {
      unlock("checkOut");
    } else if (pwFor === "memories") {
      unlock("memories");
    } else if (pwFor === "export") {
      unlock("export");
    }

    window.setTimeout(() => {
      setPwOpen(false);
      setPwValue("");
      setPwStatus("idle");
    }, 450);
  };

  const tapIcon = (key: UnlockKey) => {
    // After checkout, only memories + export active
    if (memoryMode && key !== "memories" && key !== "export") return;

    const isUnlocked = state.unlocked[key];

    if (!isUnlocked) {
      openPasswordFor(key);
      return;
    }

    // unlocked behavior
    if (key === "camera") {
      fileInputRef.current?.click();
      return;
    }
    if (key === "gallery") {
      setScreen("gallery");
      return;
    }
    if (key === "checkIn") {
      setConfirm({
        title: "Confirm action",
        text: "Save check-in now?",
        onConfirm: () => doCheckIn(),
      });
      return;
    }
    if (key === "checkOut") {
      setScreen("checkout");
      return;
    }
    if (key === "memories") {
      setScreen("memories");
      return;
    }
    if (key === "export") {
      openExportConfirm();
      return;
    }
  };

  const doCheckIn = () => {
    const at = Date.now();
    setConfirm(null);
    setState((s) => ({
      ...s,
      checkInAt: at,
      unlocked: { ...s.unlocked, checkOut: true },
      tripEvents: [...s.tripEvents, { type: "checkin", at }],
    }));
    showToast("Check-in saved");
  };

  const doCheckOut = () => {
    const at = Date.now();
    setState((s) => ({
      ...s,
      checkOutAt: at,
      unlocked: { ...s.unlocked, memories: true, export: true, checkOut: true },
      tripEvents: [
        ...s.tripEvents,
        { type: "checkout", at, note: "End of trip" },
      ],
    }));
    showToast("Check-out saved");
    // move to memories
    window.setTimeout(() => setScreen("memories"), 350);
  };

  const addMoment = () => {
    const note = momentText.trim();
    if (!note) return;
    const at = Date.now();
    setMomentOpen(false);
    setMomentText("");
    setState((s) => ({
      ...s,
      tripEvents: [...s.tripEvents, { type: "arrival", at, note }],
    }));
    showToast("Moment saved");
  };

  const onCaptureFile = async (file: File | null) => {
    if (!file) return;
    const at = Date.now();
    const id = `${at}_${Math.random().toString(16).slice(2)}`;
    const blob = file.slice(0, file.size, file.type || "image/jpeg");

    await idbPutPhoto({ id, at, blob });
    setState((s) => ({
      ...s,
      tripEvents: [...s.tripEvents, { type: "photo", at, photoId: id }],
    }));
    await refreshPhotos();
    showToast("Saved");
  };

  const openPhotoPreview = async (id: string) => {
    const rec = await idbGetPhoto(id);
    if (!rec) return;
    const url = URL.createObjectURL(rec.blob);
    setPreview({ kind: "photo", id, blobUrl: url });
  };

  const closePreview = () => {
    if (preview?.blobUrl) URL.revokeObjectURL(preview.blobUrl);
    setPreview(null);
  };

  const deletePhoto = async (id: string) => {
    await idbDeletePhoto(id);
    setState((s) => ({
      ...s,
      tripEvents: s.tripEvents.filter(
        (e) => !(e.type === "photo" && e.photoId === id),
      ),
    }));
    await refreshPhotos();
    showToast("Deleted");
    closePreview();
  };

  const setPhotoNote = (photoId: string, note: string) => {
    setState((s) => ({
      ...s,
      photoNotes: { ...s.photoNotes, [photoId]: note },
    }));
  };

  const openExportConfirm = () => {
    setConfirm({
      title: "Download photos",
      text: "Download all photos from the trip?",
      onConfirm: () => {
        setConfirm(null);
        exportZip();
      },
    });
  };

  const exportZip = async () => {
    const all = await idbGetAllPhotos();
    const zip = new JSZip();
    const folder = zip.folder("images");
    if (!folder) return;

    for (const p of all.sort((a, b) => a.at - b.at)) {
      const name = formatFilename(p.at);
      folder.file(name, p.blob);
    }

    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "trip_images.zip";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    showToast("Download started");
  };

  // Delete entire IndexedDB used by the app
  const clearAllPhotos = async () => {
    try {
      // Delete database entirely
      const delReq = indexedDB.deleteDatabase(DB_NAME);
      await new Promise<void>((resolve, reject) => {
        delReq.onsuccess = () => resolve();
        delReq.onerror = () => reject(delReq.error);
        delReq.onblocked = () => resolve();
      });
    } catch (e) {
      // ignore
    }
    // refresh in-memory photos
    setPhotos([]);
  };

  /**
   * Timeline items
   */
  const timelineItems = useMemo(() => {
    // Merge events; ensure checkin/checkout appear if timestamps exist even if no event
    let events = [...state.tripEvents];

    if (state.checkInAt && !events.some((e) => e.type === "checkin")) {
      events.push({ type: "checkin", at: state.checkInAt });
    }
    if (state.checkOutAt && !events.some((e) => e.type === "checkout")) {
      events.push({
        type: "checkout",
        at: state.checkOutAt,
        note: "End of trip",
      });
    }

    // sort ascending
    events.sort((a, b) => a.at - b.at);
    return events;
  }, [state.tripEvents, state.checkInAt, state.checkOutAt]);

  /**
   * RENDER
   */
  // Nastav pozadie na body element
  useEffect(() => {
    const prev = document.body.style.background;
    document.body.style.background = `url(${ASSETS.wallpaper}) center/cover fixed`;
    return () => {
      document.body.style.background = prev;
    };
  }, []);

  // Zakáž scrollovanie stránky keď sme na Home obrazovke
  useEffect(() => {
    const prev = document.body.style.overflow;
    if (screen === "home") {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = prev;
    }
    return () => {
      document.body.style.overflow = prev;
    };
  }, [screen]);

  return (
    <div className="min-h-full w-full text-zinc-900">
      {/* Soft overlay for readability */}
      <div className="min-h-full w-full">
        {/* Desktop guard */}
        {!isMobile && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
            <div className="relative max-w-sm w-full rounded-[28px] bg-white/80 backdrop-blur-xl p-6 shadow-2xl text-center">
              <div className="font-semibold text-lg">Phone only</div>
              <div className="mt-2 text-sm text-zinc-700">
                Please open this on a phone-sized screen.
              </div>
            </div>
          </div>
        )}

        {/* Intro */}
        {!state.introDone && (
          <div className="fixed inset-0 z-40 flex flex-col items-center justify-center px-6">
            <div className="absolute inset-0 bg-pink-200/50 backdrop-blur-sm" />
            <div className="relative w-full max-w-sm text-center">
              <div className="text-5xl font-semibold tracking-tight drop-shadow-sm">
                {greetings[greetIdx]}
              </div>
              <button
                className="mt-10 w-full rounded-full bg-white/80 backdrop-blur px-6 py-4 shadow-xl font-semibold active:scale-[0.98] transition"
                onClick={startIntro}
              >
                Start
              </button>
            </div>
          </div>
        )}

        {/* Hidden camera input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0] || null;
            // reset so same file can be selected again
            e.currentTarget.value = "";
            onCaptureFile(file);
          }}
        />

        {/* Main content wrapper */}
        <div className="min-h-full w-full">
          {/* Status bar (uses safe-area inset; shows time + icons) */}
          <div
            className="px-5 flex items-center justify-between text-zinc-900/80 bg-pink-100/50"
            style={{ paddingTop: "env(safe-area-inset-top)" }}
          >
            <div className="text-sm font-semibold">
              {now.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </div>
            <div className="flex items-center gap-2">
              <StatusIcons />
            </div>
          </div>

          {/* Screen content */}
          {screen === "home" && (
            <HomeScreen
              state={state}
              tripActive={tripActive}
              memoryMode={memoryMode}
              onTapIcon={tapIcon}
              onAddMoment={() => setMomentOpen(true)}
              onGoMemories={() => setScreen("memories")}
              onGoSettings={() => setSettingsOpen(true)}
            />
          )}

          {screen === "gallery" && (
            <GalleryScreen
              memoryMode={memoryMode}
              photos={photos}
              onBack={() => setScreen("home")}
              onOpenPhoto={(id) => openPhotoPreview(id)}
            />
          )}

          {screen === "checkout" && (
            <CheckOutScreen
              onBack={() => setScreen("home")}
              canCheckOut={!!state.checkInAt && !state.checkOutAt}
              onCheckOut={() =>
                setConfirm({
                  title: "Confirm action",
                  text: "Check out now?",
                  onConfirm: () => {
                    setConfirm(null);
                    doCheckOut();
                  },
                })
              }
            />
          )}

          {screen === "memories" && (
            <MemoriesScreen
              memoryMode={memoryMode}
              events={timelineItems}
              photoNotes={state.photoNotes}
              onBack={() => setScreen("home")}
              onOpenPhoto={(id) => openPhotoPreview(id)}
              onEditPhotoNote={(id, note) => setPhotoNote(id, note)}
            />
          )}
        </div>

        {/* Dock */}
        <Dock
          memoryMode={memoryMode}
          unlocked={state.unlocked}
          onTap={(k) => tapIcon(k)}
          active={screen}
          onHome={() => setScreen("home")}
        />

        {/* Settings modal */}
        <BlurModal
          open={settingsOpen}
          title="Settings"
          onClose={() => setSettingsOpen(false)}
          variant="form"
        >
          <div className="text-center text-sm text-zinc-700">
            <div className="mb-3">For developer only</div>
            <button
              className="w-full rounded-full bg-white/80 backdrop-blur px-6 py-3 shadow font-semibold active:scale-[0.98] transition"
              onClick={() => {
                setResetPw("");
                setResetStatus("idle");
                setResetShake(false);
                setResetOpen(true);
                setSettingsOpen(false);
              }}
            >
              Reset app
            </button>
          </div>
        </BlurModal>

        {/* Reset password modal */}
        <BlurModal
          open={resetOpen}
          title="Enter password to reset"
          onClose={() => setResetOpen(false)}
          variant="alert"
        >
          <div
            className={classNames(
              "transition",
              resetShake && "animate-[shake_0.45s_ease-in-out]",
            )}
          >
            <input
              value={resetPw}
              onChange={(e) => setResetPw(e.target.value)}
              className="w-full rounded-2xl px-4 py-3 bg-white/80 backdrop-blur shadow-inner outline-none text-base"
              placeholder="Password"
              type="text"
              inputMode="text"
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
            />
            <button
              className="mt-3 w-full rounded-full bg-white/80 backdrop-blur px-6 py-3 shadow font-semibold active:scale-[0.98] transition"
              onClick={async () => {
                const v = normalizePass(resetPw);
                const ok =
                  v === normalizePass(RESET_PASS) || TEXT_PASS.includes(v);
                if (!ok) {
                  setResetStatus("bad");
                  setResetShake(true);
                  haptic();
                  window.setTimeout(() => setResetShake(false), 450);
                  return;
                }

                setResetStatus("ok");
                // perform reset: clear localStorage, clear photos DB, reset state
                localStorage.removeItem(LS_KEY);
                await clearAllPhotos();
                setState(defaultState);
                setResetOpen(false);
                showToast("App reset");
              }}
            >
              Reset
            </button>

            <div className="mt-3 text-center text-sm font-semibold">
              {resetStatus === "bad" && (
                <span className="text-rose-600">ACCESS DENIED</span>
              )}
              {resetStatus === "ok" && (
                <span className="text-emerald-700">RESET</span>
              )}
              {resetStatus === "idle" && (
                <span className="text-zinc-600"> </span>
              )}
            </div>
          </div>
        </BlurModal>

        {/* Password modal */}
        <BlurModal
          open={pwOpen}
          title="Enter password"
          onClose={() => setPwOpen(false)}
        >
          <div
            className={classNames(
              "transition",
              shake && "animate-[shake_0.45s_ease-in-out]",
            )}
          >
            <input
              value={pwValue}
              onChange={(e) => setPwValue(e.target.value)}
              className="w-full rounded-2xl px-4 py-3 bg-white/80 backdrop-blur shadow-inner outline-none text-base"
              placeholder="Password"
              type="text"
              inputMode="text"
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
            />
            <button
              className="mt-3 w-full rounded-full bg-white/80 backdrop-blur px-6 py-3 shadow font-semibold active:scale-[0.98] transition"
              onClick={handlePasswordOK}
            >
              OK
            </button>

            <div className="mt-3 text-center text-sm font-semibold">
              {pwStatus === "bad" && (
                <span className="text-rose-600">ACCESS DENIED</span>
              )}
              {pwStatus === "ok" && (
                <span className="text-emerald-700">ACCESS GRANTED</span>
              )}
              {pwStatus === "idle" && <span className="text-zinc-600"> </span>}
            </div>
          </div>
          <style>{`
            @keyframes shake {
              0% { transform: translateX(0); }
              20% { transform: translateX(-10px); }
              40% { transform: translateX(10px); }
              60% { transform: translateX(-6px); }
              80% { transform: translateX(6px); }
              100% { transform: translateX(0); }
            }
          `}</style>
        </BlurModal>

        {/* Confirm modal */}
        <BlurModal
          open={!!confirm}
          title={confirm?.title || ""}
          onClose={() => setConfirm(null)}
          variant="actionsheet"
        >
          <div className="text-center text-sm text-zinc-700">
            {confirm?.text}
          </div>
          <button
            className="mt-4 w-full rounded-full bg-white/80 backdrop-blur px-6 py-3 shadow font-semibold active:scale-[0.98] transition"
            onClick={() => confirm?.onConfirm()}
          >
            Confirm
          </button>
        </BlurModal>

        {/* Add moment modal */}
        <BlurModal
          open={momentOpen}
          title="Add moment"
          onClose={() => setMomentOpen(false)}
        >
          <input
            value={momentText}
            onChange={(e) => setMomentText(e.target.value)}
            className="w-full rounded-2xl px-4 py-3 bg-white/80 backdrop-blur shadow-inner outline-none text-base"
            placeholder="Write a short note"
            type="text"
            inputMode="text"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
          />
          <button
            className="mt-3 w-full rounded-full bg-white/80 backdrop-blur px-6 py-3 shadow font-semibold active:scale-[0.98] transition disabled:opacity-60"
            onClick={addMoment}
            disabled={!momentText.trim()}
          >
            Save
          </button>
        </BlurModal>

        {/* Photo preview */}
        {preview && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm">
            <div className="absolute inset-0" onClick={closePreview} />
            <div className="relative h-full w-full flex flex-col items-center justify-center px-5">
              <div className="absolute top-[calc(env(safe-area-inset-top)+12px)] right-5">
                <button
                  className="rounded-full bg-white/80 backdrop-blur px-4 py-2 shadow font-semibold active:scale-[0.98] transition"
                  onClick={closePreview}
                >
                  Close
                </button>
              </div>

              <div className="max-w-md w-full">
                <div className="mb-3 text-center text-white/90 text-sm">
                  {formatTS(Number(preview.id.split("_")[0]) || Date.now())}
                </div>
                <img
                  src={preview.blobUrl}
                  className="w-full max-h-[70vh] object-contain rounded-[24px] shadow-2xl"
                  alt=""
                />

                {/* Note (editable only in memories mode OR during trip) */}
                <div className="mt-3 rounded-[24px] bg-white/15 backdrop-blur p-3">
                  <div className="text-white/80 text-xs mb-1">Description</div>
                  <textarea
                    value={state.photoNotes[preview.id] || ""}
                    onChange={(e) => setPhotoNote(preview.id, e.target.value)}
                    className="w-full rounded-[18px] bg-white/80 text-zinc-900 px-3 py-2 outline-none text-sm"
                    rows={2}
                    placeholder="Add a short description"
                    disabled={false}
                  />
                </div>

                {/* Delete only if not memoryMode (spec allows delete in Gallery; after checkout it's read-only, so hide) */}
                {!memoryMode && (
                  <button
                    className="mt-4 w-full rounded-full bg-rose-500/90 text-white px-6 py-3 shadow font-semibold active:scale-[0.98] transition"
                    onClick={() => deletePhoto(preview.id)}
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {toast && <Toast text={toast} />}
      </div>
    </div>
  );
}

function StatusIcons() {
  return (
    <div className="flex items-center gap-2">
      <svg
        width="18"
        height="12"
        viewBox="0 0 18 12"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="1"
          y="7"
          width="2"
          height="4"
          rx="1"
          fill="currentColor"
          opacity="0.6"
        />
        <rect
          x="5"
          y="5"
          width="2"
          height="6"
          rx="1"
          fill="currentColor"
          opacity="0.7"
        />
        <rect
          x="9"
          y="3"
          width="2"
          height="8"
          rx="1"
          fill="currentColor"
          opacity="0.85"
        />
        <rect x="13" y="1" width="2" height="10" rx="1" fill="currentColor" />
      </svg>
      <svg
        width="18"
        height="12"
        viewBox="0 0 20 14"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M2 5.5C4.5 2.5 6.9 1 10 1s5.5 1.5 8 4.5"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.6"
        />
        <path
          d="M4.5 8C6.2 6 7.8 5 10 5s3.8 1 5.5 3"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.85"
        />
        <path
          d="M10 12.5h0"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      <svg
        width="26"
        height="12"
        viewBox="0 0 26 12"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="1"
          y="2"
          width="20"
          height="8"
          rx="4"
          stroke="currentColor"
          strokeWidth="1.5"
          opacity="0.8"
        />
        <rect
          x="22.5"
          y="4"
          width="2.5"
          height="4"
          rx="2"
          fill="currentColor"
          opacity="0.8"
        />
        <rect x="3" y="4" width="14" height="4" rx="2" fill="currentColor" />
      </svg>
    </div>
  );
}

function HomeScreen({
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
  // iOS-like widget + icon grid + search pill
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
      {/* Widget */}
      <div className="mt-4 rounded-[28px] overflow-hidden shadow-2xl bg-white/35 backdrop-blur">
        <div className="relative">
          <img src={ASSETS.widget} alt="" />
          <div className="absolute" />
          <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between"></div>
        </div>
      </div>

      {/* Icon grid */}
      <div className="mt-6 grid grid-cols-4 gap-x-4 gap-y-6">
        {icons.map((it) => {
          if (it.isSettings) {
            return (
              <button
                key={it.key}
                className="flex flex-col items-center gap-2 active:scale-[0.98] transition"
                onClick={onGoSettings}
              >
                <div className="relative">
                  <div className="w-[64px] h-[64px] rounded-[18px] shadow-2xl bg-white/45 backdrop-blur overflow-hidden">
                    <img
                      src={ASSETS.icons.settings}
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
                    src={ASSETS.icons[key]}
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

      {/* Search pill removed */}

      {/* Add moment button removed per user request */}
    </div>
  );
}

function LockGlyph() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M7.5 11V8.8A4.5 4.5 0 0 1 12 4.3a4.5 4.5 0 0 1 4.5 4.5V11"
        stroke="white"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M7 11h10a2 2 0 0 1 2 2v5.5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V13a2 2 0 0 1 2-2z"
        fill="white"
        opacity="0.85"
      />
      <path
        d="M12 14.5v3"
        stroke="#000"
        strokeOpacity="0.55"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function GalleryScreen({
  photos,
  onBack,
  onOpenPhoto,
  memoryMode,
}: {
  photos: PhotoRecord[];
  onBack: () => void;
  onOpenPhoto: (id: string) => void;
  memoryMode: boolean;
}) {
  return (
    <div className="px-5">
      <div className="mt-4 flex items-center justify-between">
        <button
          className="rounded-full bg-white/70 backdrop-blur px-4 py-2 shadow font-semibold active:scale-[0.98] transition"
          onClick={onBack}
        >
          Back
        </button>
        <div className="font-semibold text-zinc-900/90">Gallery</div>
        <div className="w-[64px]" />
      </div>

      {memoryMode && (
        <div className="mt-3 text-center text-xs text-zinc-800/70">
          Read-only mode
        </div>
      )}

      <div className="mt-5 grid grid-cols-2 gap-4">
        {photos.map((p) => {
          const url = URL.createObjectURL(p.blob);
          return (
            <button
              key={p.id}
              className="rounded-[22px] overflow-hidden shadow-2xl bg-white/50 backdrop-blur active:scale-[0.98] transition"
              onClick={() => onOpenPhoto(p.id)}
              onMouseLeave={() => URL.revokeObjectURL(url)}
            >
              <img src={url} alt="" className="w-full h-[150px] object-cover" />
              <div className="px-3 py-2 text-left text-xs text-zinc-800/80">
                {formatTS(p.at)}
              </div>
            </button>
          );
        })}
        {photos.length === 0 && (
          <div className="col-span-2 text-center text-sm text-zinc-800/70 mt-8">
            No photos yet
          </div>
        )}
      </div>
    </div>
  );
}

function CheckOutScreen({
  onBack,
  canCheckOut,
  onCheckOut,
}: {
  onBack: () => void;
  canCheckOut: boolean;
  onCheckOut: () => void;
}) {
  return (
    <div className="px-5">
      <div className="mt-4 flex items-center justify-between">
        <button
          className="rounded-full bg-white/70 backdrop-blur px-4 py-2 shadow font-semibold active:scale-[0.98] transition"
          onClick={onBack}
        >
          Back
        </button>
        <div className="font-semibold text-zinc-900/90">Check-out</div>
        <div className="w-[64px]" />
      </div>

      <div className="mt-10">
        <button
          className="w-full rounded-[28px] bg-white/80 backdrop-blur shadow-2xl px-6 py-6 text-lg font-semibold active:scale-[0.99] transition disabled:opacity-60"
          onClick={onCheckOut}
          disabled={!canCheckOut}
        >
          CHECK OUT
        </button>
        {!canCheckOut && (
          <div className="mt-3 text-center text-xs text-zinc-800/70">
            Check-in required
          </div>
        )}
      </div>
    </div>
  );
}

function MemoriesScreen({
  events,
  photoNotes,
  onBack,
  onOpenPhoto,
  onEditPhotoNote,
  memoryMode,
}: {
  events: TripEvent[];
  photoNotes: Record<string, string>;
  onBack: () => void;
  onOpenPhoto: (id: string) => void;
  onEditPhotoNote: (id: string, note: string) => void;
  memoryMode: boolean;
}) {
  return (
    <div className="px-5">
      <div className="mt-4 flex items-center justify-between">
        <button
          className="rounded-full bg-white/70 backdrop-blur px-4 py-2 shadow font-semibold active:scale-[0.98] transition"
          onClick={onBack}
        >
          Back
        </button>
        <div className="font-semibold text-zinc-900/90">Memories</div>
        <div className="w-[64px]" />
      </div>

      {memoryMode && (
        <div className="mt-3 text-center text-xs text-zinc-800/70">
          Memory mode
        </div>
      )}

      <div className="mt-5 space-y-4 pb-10">
        {events.map((e, idx) => (
          <TimelineCard
            key={`${e.type}_${e.at}_${idx}`}
            e={e}
            photoNote={e.photoId ? photoNotes[e.photoId] : undefined}
            onOpenPhoto={onOpenPhoto}
            onEditPhotoNote={onEditPhotoNote}
          />
        ))}
        {events.length === 0 && (
          <div className="text-center text-sm text-zinc-800/70 mt-10">
            Nothing yet
          </div>
        )}
      </div>
    </div>
  );
}

function TimelineCard({
  e,
  photoNote,
  onOpenPhoto,
  onEditPhotoNote,
}: {
  e: TripEvent;
  photoNote?: string;
  onOpenPhoto: (id: string) => void;
  onEditPhotoNote: (id: string, note: string) => void;
}) {
  const title =
    e.type === "checkin"
      ? "Check-in"
      : e.type === "checkout"
        ? "Check-out"
        : e.type === "arrival"
          ? "Moment"
          : "Photo";

  return (
    <div className="rounded-[28px] bg-white/60 backdrop-blur shadow-2xl p-4">
      <div className="flex items-start justify-between">
        <div className="font-semibold text-zinc-900/90">{title}</div>
        <div className="text-xs text-zinc-700/80">{formatTS(e.at)}</div>
      </div>

      {e.type === "arrival" && (
        <div className="mt-2 text-sm text-zinc-800/80">{e.note}</div>
      )}

      {e.type === "checkout" && (
        <div className="mt-2 text-sm text-zinc-800/80">
          {e.note || "End of trip"}
        </div>
      )}

      {e.type === "photo" && e.photoId && (
        <div className="mt-3">
          <button
            className="w-full rounded-[24px] bg-white/55 overflow-hidden shadow active:scale-[0.99] transition"
            onClick={() => onOpenPhoto(e.photoId!)}
          >
            <div className="px-4 py-4 text-center text-sm font-semibold text-zinc-900/80">
              Open photo
            </div>
          </button>
          <div className="mt-3">
            <div className="text-xs text-zinc-700/80 mb-1">Description</div>
            <input
              value={photoNote || ""}
              onChange={(ev) => onEditPhotoNote(e.photoId!, ev.target.value)}
              className="w-full rounded-2xl px-4 py-3 bg-white/80 backdrop-blur shadow-inner outline-none text-sm"
              placeholder="Add a short description"
              type="text"
              inputMode="text"
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function Dock({
  unlocked,
  onTap,
  active,
  onHome,
  memoryMode,
}: {
  unlocked: Record<UnlockKey, boolean>;
  onTap: (k: UnlockKey) => void;
  active: Screen;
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
