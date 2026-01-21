import React, { useEffect, useMemo, useRef, useState } from "react";
import IosButton from "./components/IosButton";
import BlurModal from "./components/BlurModal";
import JSZip from "jszip";

const RESET_PASS = "resetapp";
const CAMERA_PIN = "1234";
const TEXT_PASS = ["mymelody", "mymelody"];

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
  photoNotes: Record<string, string>;
};

type PhotoRecord = {
  id: string;
  at: number;
  blob: Blob;
};

const defaultState: AppState = {
  introDone: true,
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

function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}



function Toast({ text, offset = 90 }: { text: string; offset?: number }) {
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
    settings: "/assets/icons/Settings.png",
  } as Record<string, string>,
};

type Screen = "home" | "gallery" | "checkout" | "memories";

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [screen, setScreen] = useState<Screen>("home");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetPw, setResetPw] = useState("");
  const [resetStatus, setResetStatus] = useState<"idle" | "ok" | "bad">("idle");
  const [resetShake, setResetShake] = useState(false);

  const [toast, setToast] = useState<{ text: string; offset?: number } | null>(null);
  const toastTimer = useRef<number | null>(null);

  const [isMobile, setIsMobile] = useState<boolean>(() => isPhoneWidth());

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
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [swipeDx, setSwipeDx] = useState(0);
  const [swipeActive, setSwipeActive] = useState(false);
  const [swipeAnimating, setSwipeAnimating] = useState(false);

  const tripActive = !!state.checkInAt && !state.checkOutAt;
  const memoryMode = !!state.checkOutAt;

  // Disable native scrolling and zooming while the app runs.
  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevTouchAction = document.documentElement.style.touchAction;
    const meta = document.querySelector('meta[name="viewport"]') as HTMLMetaElement | null;
    const prevMeta = meta ? meta.getAttribute('content') : null;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    // prevent default touch behaviors (pinch/scroll)
    document.documentElement.style.touchAction = 'none';

    if (meta) {
      // append no-zoom directives if not present
      const content = meta.getAttribute('content') || '';
      if (!/user-scalable/.test(content) || !/maximum-scale/.test(content)) {
        meta.setAttribute('content', (content + ', user-scalable=no, maximum-scale=1.0').replace(/^,\s*/, ''));
      }
    }

    const onTouchMove = (e: TouchEvent) => {
      // prevent pinch-zoom (more than one touch) and scrolling
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
      }
    };

    const onGesture = (e: Event) => {
      // iOS gesture events
      e.preventDefault();
    };

    const onWheel = (e: WheelEvent) => {
      // prevent pinch-to-zoom via ctrl+wheel
      if ((e as any).ctrlKey) e.preventDefault();
    };

    window.addEventListener('touchmove', onTouchMove, { passive: false });
    // gesture events exist on some browsers (iOS)
    (window as any).addEventListener?.('gesturestart', onGesture);
    (window as any).addEventListener?.('gesturechange', onGesture);
    window.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      document.body.style.overflow = prevBodyOverflow || '';
      document.documentElement.style.overflow = prevHtmlOverflow || '';
      document.documentElement.style.touchAction = prevTouchAction || '';
      if (meta && prevMeta != null) meta.setAttribute('content', prevMeta);
      window.removeEventListener('touchmove', onTouchMove);
      (window as any).removeEventListener?.('gesturestart', onGesture);
      (window as any).removeEventListener?.('gesturechange', onGesture);
      window.removeEventListener('wheel', onWheel);
    };
  }, []);

  const showToast = (t: string | { text: string; duration?: number; offset?: number }) => {
    let text: string;
    let duration = 2000;
    let offset = 90; // px
    if (typeof t === "string") {
      text = t;
    } else {
      text = t.text;
      if (typeof t.duration === "number") duration = t.duration;
      if (typeof t.offset === "number") offset = t.offset;
    }

    setToast({ text, offset });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), duration) as unknown as number;
  };

  const refreshPhotos = async () => {
    const all = await idbGetAllPhotos();
    setPhotos(all);
  };

  useEffect(() => {
    refreshPhotos();
  }, []);

  
  const [now, setNow] = useState<Date>(new Date());
  
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);
  
  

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

    if (pwFor === "camera" || pwFor === "gallery") {
      ok = v === normalizePass(CAMERA_PIN);
    } else {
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

    if (pwFor === "camera" || pwFor === "gallery") {
      unlock("camera");
      unlock("gallery");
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
    if (memoryMode && key !== "memories" && key !== "export") return;

    // memories and export should not prompt for password — they remain locked
    // until check-out happens. If user hasn't checked out yet, ignore tap.
    if (key === "memories" || key === "export") {
      if (!state.checkOutAt) {
        showToast({ text: "Locked until check-out", duration: 3500, offset: 130 });
        return;
      }
      // if check-out already happened, proceed (they are unlocked by doCheckOut)
      if (key === "memories") {
        setScreen("memories");
        return;
      }
      if (key === "export") {
        openExportConfirm();
        return;
      }
    }

    // Special case: Check-out should be locked until check-in; do not prompt for password.
    if (key === "checkOut" && !state.checkInAt) {
      showToast({ text: "Locked until check-in", duration: 3500, offset: 130 });
      return;
    }

    const isUnlocked = state.unlocked[key];

    if (!isUnlocked) {
      openPasswordFor(key);
      return;
    }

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
      setConfirm({
        title: "Confirm action",
        text: "Save check-out now?",
        onConfirm: () => doCheckOut(),
      });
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

  const clearAllPhotos = async () => {
    try {
      const delReq = indexedDB.deleteDatabase(DB_NAME);
      await new Promise<void>((resolve, reject) => {
        delReq.onsuccess = () => resolve();
        delReq.onerror = () => reject(delReq.error);
        delReq.onblocked = () => resolve();
      });
    } catch (e) {}
    setPhotos([]);
  };

  const timelineItems = useMemo(() => {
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

    events.sort((a, b) => a.at - b.at);
    return events;
  }, [state.tripEvents, state.checkInAt, state.checkOutAt]);

  useEffect(() => {
    const prevBody = {
      backgroundImage: document.body.style.backgroundImage,
      backgroundSize: document.body.style.backgroundSize,
      backgroundPosition: document.body.style.backgroundPosition,
      backgroundRepeat: document.body.style.backgroundRepeat,
      backgroundAttachment: document.body.style.backgroundAttachment,
      minHeight: document.body.style.minHeight,
      backgroundColor: document.body.style.backgroundColor,
    };
    const prevHtml = {
      backgroundImage: document.documentElement.style.backgroundImage,
      backgroundSize: document.documentElement.style.backgroundSize,
      backgroundPosition: document.documentElement.style.backgroundPosition,
      backgroundRepeat: document.documentElement.style.backgroundRepeat,
      backgroundColor: document.documentElement.style.backgroundColor,
      minHeight: document.documentElement.style.minHeight,
    };

    const url = `url(${ASSETS.wallpaper})`;
    // Apply wallpaper to root element only to avoid double layering
    document.documentElement.style.backgroundImage = url;
    document.documentElement.style.backgroundSize = "cover";
    document.documentElement.style.backgroundPosition = "center center";
    document.documentElement.style.backgroundRepeat = "no-repeat";
    document.documentElement.style.backgroundColor = "#fdf2f8";
    document.documentElement.style.minHeight = "100dvh";

    // Clear body background so only a single background is visible and the wallpaper fits fullscreen
    document.body.style.backgroundImage = "";
    document.body.style.backgroundSize = "";
    document.body.style.backgroundPosition = "";
    document.body.style.backgroundRepeat = "";
    document.body.style.backgroundAttachment = "";
    document.body.style.minHeight = "100dvh";
    document.body.style.backgroundColor = "transparent";

    return () => {
      document.body.style.backgroundImage = prevBody.backgroundImage || "";
      document.body.style.backgroundSize = prevBody.backgroundSize || "";
      document.body.style.backgroundPosition = prevBody.backgroundPosition || "";
      document.body.style.backgroundRepeat = prevBody.backgroundRepeat || "";
      document.body.style.backgroundAttachment = prevBody.backgroundAttachment || "";
      document.body.style.minHeight = prevBody.minHeight || "";
      document.body.style.backgroundColor = prevBody.backgroundColor || "";
      document.documentElement.style.backgroundImage = prevHtml.backgroundImage || "";
      document.documentElement.style.backgroundSize = prevHtml.backgroundSize || "";
      document.documentElement.style.backgroundPosition = prevHtml.backgroundPosition || "";
      document.documentElement.style.backgroundRepeat = prevHtml.backgroundRepeat || "";
      document.documentElement.style.backgroundColor = prevHtml.backgroundColor || "";
      document.documentElement.style.minHeight = prevHtml.minHeight || "";
    };
  }, []);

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

  useEffect(() => {
    saveState(state);
  }, [state]);

  // Edge-swipe (left -> right) to go back to Home like iPhone
  useEffect(() => {
    // interactive edge-swipe (iPhone-like) with visual feedback
    let startX = 0;
    let startY = 0;
    let tracking = false;
    const EDGE = 28;

    function onTouchStart(e: TouchEvent) {
      if (confirm || pwOpen || settingsOpen || resetOpen || momentOpen || preview) return;
      const t = e.touches[0];
      startX = t.clientX;
      startY = t.clientY;
      tracking = startX <= EDGE;
      if (tracking) {
        setSwipeAnimating(false);
        setSwipeActive(true);
      }
    }

    function onTouchMove(e: TouchEvent) {
      if (!tracking) return;
      const t = e.touches[0];
      const dx = Math.max(0, t.clientX - startX);
      const dy = Math.abs(t.clientY - startY);
      // if vertical gesture dominates, cancel tracking
      if (dy > 30 && dy > dx * 0.6) {
        tracking = false;
        setSwipeActive(false);
        setSwipeDx(0);
        return;
      }
      e.preventDefault();
      setSwipeDx(dx);
    }

    function onTouchEnd(e: TouchEvent) {
      if (!tracking) return;
      const t = e.changedTouches[0];
      const dx = Math.max(0, t.clientX - startX);
      tracking = false;
      const threshold = Math.min(window.innerWidth * 0.25, 140);
      if (dx > threshold && screen !== "home") {
        // complete the transition
        setSwipeAnimating(true);
        setSwipeDx(window.innerWidth);
        window.setTimeout(() => {
          setSwipeAnimating(false);
          setSwipeActive(false);
          setSwipeDx(0);
          setScreen("home");
        }, 220);
      } else {
        // cancel, animate back
        setSwipeAnimating(true);
        setSwipeDx(0);
        window.setTimeout(() => {
          setSwipeAnimating(false);
          setSwipeActive(false);
        }, 200);
      }
    }

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd);
    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
    };
  }, [confirm, pwOpen, settingsOpen, resetOpen, momentOpen, preview, screen]);

  const contentStyle: React.CSSProperties = (() => {
    if (!swipeActive && !swipeAnimating) return {};
    const w = typeof window !== "undefined" ? window.innerWidth : 375;
    const progress = Math.min(1, swipeDx / w);
    const scale = 1 - progress * 0.02; // slight scale like iOS
    const shadowOpacity = 0.45 * progress;
    return {
      transform: `translateX(${swipeDx}px) scale(${scale})`,
      transition: swipeAnimating ? "transform 200ms ease-out" : "none",
      boxShadow: `-40px 0 60px rgba(2,6,23,${shadowOpacity})`,
      borderRadius: progress > 0 ? 18 : 0,
      overflow: "hidden",
    } as React.CSSProperties;
  })();

  return (
    <div className="min-h-full w-full text-zinc-900">
      <div ref={contentRef} style={contentStyle} className="min-h-full w-full">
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

        {/* intro overlay removed */}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0] || null;
            e.currentTarget.value = "";
            onCaptureFile(file);
          }}
        />

        <div className="min-h-full w-full">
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

          {/* Check-out screen removed: check-out now uses a confirmation modal triggered from the Dock */}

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

        <Dock
          memoryMode={memoryMode}
          unlocked={state.unlocked}
          onTap={(k) => tapIcon(k)}
          active={screen}
          onHome={() => setScreen("home")}
        />

        {/* Settings Modal - iOS ActionSheet */}
        <BlurModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          variant="actionsheet"
          buttons={[
            {
              label: "Reset app",
              onPress: () => {
                setResetPw("");
                setResetStatus("idle");
                setResetShake(false);
                setResetOpen(true);
                setSettingsOpen(false);
              },
              role: "destructive",
            },
            {
              label: "Cancel",
              role: "cancel",
              onPress: () => setSettingsOpen(false),
            },
          ]}
        />

        {/* Reset Password Modal */}
        <BlurModal
          open={resetOpen}
          title="Only for developer"
          onClose={() => setResetOpen(false)}
          variant="alert"
          shake={resetShake}
          buttons={[
            { label: "Cancel", role: "cancel", onPress: () => setResetOpen(false) },
            {
              label: "Reset",
              role: "destructive",
              onPress: async () => {
                const v = normalizePass(resetPw);
                const ok = v === normalizePass(RESET_PASS) || TEXT_PASS.includes(v);
                if (!ok) {
                  setResetStatus("bad");
                  setResetShake(true);
                  haptic();
                  window.setTimeout(() => setResetShake(false), 450);
                  return;
                }
                setResetStatus("ok");
                localStorage.removeItem(LS_KEY);
                await clearAllPhotos();
                setState(defaultState);
                setResetOpen(false);
                showToast("App reset");
              },
            },
          ]}
        >
          <div className={classNames("transition")}>
            <input
              value={resetPw}
              onChange={(e) => setResetPw(e.target.value)}
              className="w-full rounded-xl px-4 py-3 bg-zinc-100 text-base outline-none focus:bg-zinc-200/50 transition"
              placeholder="Password"
              type="text"
              inputMode="text"
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
            />
            {resetStatus === "bad" && (
              <div className="mt-2 text-[13px] text-red-500 text-center">Access Denied</div>
            )}
            {resetStatus === "ok" && (
              <div className="mt-2 text-[13px] text-green-600 text-center">Reset Complete</div>
            )}
          </div>
        </BlurModal>

        {/* Password Modal */}
        <BlurModal
          open={pwOpen}
          title="Enter Password"
          onClose={() => setPwOpen(false)}
          variant="alert"
          shake={shake}
          buttons={[
            { label: "Cancel", role: "cancel", onPress: () => setPwOpen(false) },
            { label: "OK", role: "default", onPress: () => handlePasswordOK() },
          ]}
        >
          <div className={classNames("transition")}>
            <input
              value={pwValue}
              onChange={(e) => setPwValue(e.target.value)}
              className="w-full rounded-xl px-4 py-3 bg-zinc-100 text-base outline-none focus:bg-zinc-200/50 transition"
              placeholder="Password"
              type="text"
              inputMode="text"
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
            />
            {pwStatus === "bad" && (
              <div className="mt-2 text-[13px] text-red-500 text-center">Access Denied</div>
            )}
            {pwStatus === "ok" && (
              <div className="mt-2 text-[13px] text-green-600 text-center">Access Granted</div>
            )}
          </div>
        </BlurModal>

        {/* Confirm Modal */}
        <BlurModal
          open={!!confirm}
          title={confirm?.title || ""}
          onClose={() => setConfirm(null)}
          variant="alert"
          buttons={[
            { label: "Confirm", role: "default", onPress: () => { confirm?.onConfirm(); setConfirm(null); } }
          ]}
        >
          {confirm?.text}
        </BlurModal>

        {/* Add Moment Modal */}
        <BlurModal
          open={momentOpen}
          title="Add Moment"
          onClose={() => setMomentOpen(false)}
          variant="form"
          buttons={[
            { label: "Cancel", role: "cancel", onPress: () => setMomentOpen(false) },
            { label: "Save", role: "default", onPress: () => { addMoment(); } , disabled: !momentText.trim() },
          ]}
        >
          <input
            value={momentText}
            onChange={(e) => setMomentText(e.target.value)}
            className="w-full rounded-xl px-4 py-3 bg-zinc-100 text-base outline-none focus:bg-zinc-200/50 transition"
            placeholder="Write a short note"
            type="text"
            inputMode="text"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
          />
        </BlurModal>

        {/* Photo Preview */}
        {preview && (
          <div className="fixed inset-0 z-50 bg-black animate-[fadeIn_0.2s_ease-out]">
            <div className="relative h-full w-full flex flex-col">
              <div className="flex items-center justify-between px-5 pt-[calc(env(safe-area-inset-top)+12px)] pb-4">
                <IosButton fullWidth={false} onClick={closePreview} className="bg-transparent shadow-none">Done</IosButton>
                {!memoryMode && (
                  <IosButton fullWidth={false} variant="destructive" onClick={() => deletePhoto(preview.id)} className="bg-transparent shadow-none">Delete</IosButton>
                )}
              </div>

              <div className="flex-1 flex items-center justify-center px-5">
                <img
                  src={preview.blobUrl}
                  className="w-full max-h-full object-contain"
                  alt=""
                />
              </div>

              <div className="px-5 pb-[calc(env(safe-area-inset-bottom)+100px)] pt-4">
                <div className="text-white/60 text-[13px] mb-3 text-center">
                  {formatTS(Number(preview.id.split("_")[0]) || Date.now())}
                </div>
                <div className="bg-zinc-900/50 backdrop-blur-xl rounded-2xl p-4">
                  <div className="text-white/60 text-[13px] mb-2">Description</div>
                  <textarea
                    value={state.photoNotes[preview.id] || ""}
                    onChange={(e) => setPhotoNote(preview.id, e.target.value)}
                    className="w-full rounded-xl bg-zinc-800/50 text-white px-3 py-3 outline-none text-[15px] placeholder:text-white/40"
                    rows={3}
                    placeholder="Add a description"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {toast && <Toast text={toast.text} offset={toast.offset} />}
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes scaleIn {
          from { opacity: 0; transform: scale(1.15); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-8px); }
          40% { transform: translateX(8px); }
          60% { transform: translateX(-6px); }
          80% { transform: translateX(6px); }
        }
      `}</style>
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
          <img src={ASSETS.widget} alt="" />
        </div>
      </div>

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
          const locked = !state.unlocked[key] || (memoryMode && key !== "memories" && key !== "export");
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
    </div>
  );
}

function LockGlyph() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
        <div className="w-[64px]" />
        <div className="font-semibold text-zinc-900/90">Gallery</div>
        <div className="w-[64px]" />
      </div>

      {memoryMode && (
        <div className="mt-3 text-center text-xs text-zinc-800/70">
          Read-only mode
        </div>
      )}

      <div className="mt-5 grid grid-cols-2 gap-4 pb-32">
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
        <div className="w-[64px]" />
        <div className="font-semibold text-zinc-900/90">Check-out</div>
        <div className="w-[64px]" />
      </div>

      <div className="mt-10">
        <IosButton
          onClick={onCheckOut}
          disabled={!canCheckOut}
          className="text-lg"
        >
          CHECK OUT
        </IosButton>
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
        <div className="w-[64px]" />
        <div className="font-semibold text-zinc-900/90">Memories</div>
        <div className="w-[64px]" />
      </div>

      {memoryMode && (
        <div className="mt-3 text-center text-xs text-zinc-800/70">
          Memory mode
        </div>
      )}

      <div className="mt-5 space-y-4 pb-32">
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
          <IosButton onClick={() => onOpenPhoto(e.photoId!)} className="rounded-[24px] bg-white/55 overflow-hidden shadow active:scale-[0.99] transition"> 
            <div className="px-4 py-4 text-center text-sm font-semibold text-zinc-900/80">Open photo</div>
          </IosButton>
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
              const locked = !unlocked[it.key] || (memoryMode && it.key !== "memories" && it.key !== "export");
              const disabled = memoryMode && it.key !== "memories" && it.key !== "export";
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