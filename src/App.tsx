import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import IosButton from "./components/IosButton";
import BlurModal from "./components/BlurModal";
import SettingsScreen from "./components/SettingsScreen";
import MemoriesScreen from "./components/MemoriesScreen";
import PhotoPreview from "./components/PhotoPreview";
import GalleryScreen from "./components/GalleryScreen";
import HomeScreen from "./components/HomeScreen";
import Dock from "./components/Dock";
import LockGlyph from "./components/LockGlyph";
import Toast from "./components/Toast";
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
    checkIn: false,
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
      // Always skip intro/welcome screen (force introDone = true)
      introDone: true,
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

// Toast component extracted to src/components/Toast.tsx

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

  const [toast, setToast] = useState<{ text: string; offset?: number } | null>(
    null,
  );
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
    const meta = document.querySelector(
      'meta[name="viewport"]',
    ) as HTMLMetaElement | null;
    const prevMeta = meta ? meta.getAttribute("content") : null;

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    // prevent default touch behaviors (pinch/scroll)
    document.documentElement.style.touchAction = "none";

    if (meta) {
      // append no-zoom directives if not present
      const content = meta.getAttribute("content") || "";
      if (!/user-scalable/.test(content) || !/maximum-scale/.test(content)) {
        meta.setAttribute(
          "content",
          (content + ", user-scalable=no, maximum-scale=1.0").replace(
            /^,\s*/,
            "",
          ),
        );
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

    window.addEventListener("touchmove", onTouchMove, { passive: false });
    // gesture events exist on some browsers (iOS)
    (window as any).addEventListener?.("gesturestart", onGesture);
    (window as any).addEventListener?.("gesturechange", onGesture);
    window.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      document.body.style.overflow = prevBodyOverflow || "";
      document.documentElement.style.overflow = prevHtmlOverflow || "";
      document.documentElement.style.touchAction = prevTouchAction || "";
      if (meta && prevMeta != null) meta.setAttribute("content", prevMeta);
      window.removeEventListener("touchmove", onTouchMove);
      (window as any).removeEventListener?.("gesturestart", onGesture);
      (window as any).removeEventListener?.("gesturechange", onGesture);
      window.removeEventListener("wheel", onWheel);
    };
  }, []);

  // Allow scrolling when on the memories screen (enable vertical pan/scroll)
  useEffect(() => {
    if (screen === "memories") {
      document.body.style.overflow = "auto";
      document.documentElement.style.overflow = "auto";
      document.documentElement.style.touchAction = "pan-y";
    } else {
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
      document.documentElement.style.touchAction = "none";
    }
  }, [screen]);

  const showToast = (
    t: string | { text: string; duration?: number; offset?: number },
  ) => {
    let text: string;
    let duration = 2000;
    let offset = 150; // px
    if (typeof t === "string") {
      text = t;
    } else {
      text = t.text;
      if (typeof t.duration === "number") duration = t.duration;
      if (typeof t.offset === "number") offset = t.offset;
    }

    setToast({ text, offset });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(
      () => setToast(null),
      duration,
    ) as unknown as number;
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
      // immediately perform check-in after successful password
      try {
        doCheckIn();
      } catch {}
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

    // If check-in or check-out already performed, make those buttons inert
    if (
      (key === "checkIn" && state.checkInAt) ||
      (key === "checkOut" && state.checkOutAt)
    ) {
      return;
    }

    // memories and export should not prompt for password — they remain locked
    // until check-out happens. If user hasn't checked out yet, ignore tap.
    if (key === "memories" || key === "export") {
      if (!state.checkOutAt) {
        showToast({
          text: "Locked until check-out",
          duration: 3500,
          offset: 130,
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
    }

    if (key === "checkOut" && !state.checkInAt) {
      showToast({ text: "Locked until check-in", duration: 3500, offset: 150 });
      return;
    }

    if (key === "gallery" && !state.unlocked.gallery) {
      showToast({ text: "Unlock camera first", duration: 3000, offset: 150 });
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
      // require password for check-in ("my melody")
      openPasswordFor("checkIn");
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
      // lock check-in after performing it, enable check-out
      unlocked: { ...s.unlocked, checkIn: false, checkOut: true },
      tripEvents: [...s.tripEvents, { type: "checkin", at }],
    }));
    showToast("Check-in saved");
  };

  const doCheckOut = () => {
    const at = Date.now();
    setState((s) => ({
      ...s,
      checkOutAt: at,
      unlocked: {
        ...s.unlocked,
        memories: true,
        export: true,
        checkIn: false,
        checkOut: false,
      },
      tripEvents: [...s.tripEvents, { type: "checkout", at }],
    }));
    showToast("Check-out saved");
    window.setTimeout(() => setScreen("memories"), 350);
  };

  const onCaptureFile = async (file: File | null) => {
    if (!file) return;
    const at = Date.now();
    const id = `${at}_${Math.random().toString(16).slice(2)}`;
    const blob = file.slice(0, file.size, file.type || "image/jpeg");
    const rec = { id, at, blob } as PhotoRecord;
    await idbPutPhoto(rec);
    setState((s) => ({
      ...s,
      tripEvents: [...s.tripEvents, { type: "photo", at, photoId: id }],
    }));
    // Update in-memory photos immediately so Gallery reflects the new image
    setPhotos((p) => [rec, ...p]);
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
    // Remove from in-memory list so Gallery updates without reloading DB
    setPhotos((p) => p.filter((x) => x.id !== id));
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
      text: "Download all photos from the birthday trip?",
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
    // pull the wallpaper a bit higher so iPhone top safe-area doesn't show a white strip
    document.documentElement.style.backgroundPosition = "center top";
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
      document.body.style.backgroundPosition =
        prevBody.backgroundPosition || "";
      document.body.style.backgroundRepeat = prevBody.backgroundRepeat || "";
      document.body.style.backgroundAttachment =
        prevBody.backgroundAttachment || "";
      document.body.style.minHeight = prevBody.minHeight || "";
      document.body.style.backgroundColor = prevBody.backgroundColor || "";
      document.documentElement.style.backgroundImage =
        prevHtml.backgroundImage || "";
      document.documentElement.style.backgroundSize =
        prevHtml.backgroundSize || "";
      document.documentElement.style.backgroundPosition =
        prevHtml.backgroundPosition || "";
      document.documentElement.style.backgroundRepeat =
        prevHtml.backgroundRepeat || "";
      document.documentElement.style.backgroundColor =
        prevHtml.backgroundColor || "";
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

    // We'll allow the swipe to start either from the left edge OR when the
    // user starts a clear horizontal move anywhere on the screen. This makes
    // the gesture feel responsive even when started from the middle.
    let maybeTrack = false;
    // remember whether tracking started from the physical edge; only
    // complete navigation when the gesture began from an edge. This
    // allows interior drags (e.g., in menus) to show motion without
    // triggering navigation on release.
    let startedFromEdge = false;
    // record gesture start time to allow velocity-based completion
    let touchStartTime = 0;
    function onTouchStart(e: TouchEvent) {
      if (
        confirm ||
        pwOpen ||
        /* allow gestures while settings/menu is open so the UI can be
           dragged visually; navigation will be suppressed on end */
        resetOpen ||
        momentOpen ||
        preview
      )
        return;
      const t = e.touches[0];
      startX = t.clientX;
      startY = t.clientY;
      // allow edge-start from left OR right edge so swipes in both
      // directions are possible. If not an edge-start, fall back to
      // maybeTrack which promotes on horizontal movement.
      tracking = startX <= EDGE || startX >= window.innerWidth - EDGE;
      startedFromEdge = tracking;
      touchStartTime = performance.now();
      maybeTrack = !tracking; // if not edge-start, we may start on move
      if (tracking) {
        setSwipeAnimating(false);
        setSwipeActive(true);
      }
    }

    function onTouchMove(e: TouchEvent) {
      const t = e.touches[0];
      const dx = t.clientX - startX; // allow negative (left) swipes
      const dy = Math.abs(t.clientY - startY);

      // If vertical gesture dominates, cancel tracking/maybeTrack
      if (dy > 30 && dy > Math.abs(dx) * 0.6) {
        tracking = false;
        maybeTrack = false;
        setSwipeActive(false);
        setSwipeDx(0);
        return;
      }

      // If we weren't tracking but movement becomes horizontal-dominant,
      // promote to tracking so the interactive swipe begins.
      if (!tracking && maybeTrack) {
        // require a small horizontal threshold to avoid accidental activation
        if (Math.abs(dx) > 8 && Math.abs(dx) > dy * 1.2) {
          tracking = true;
          // promoted from a non-edge start, do not mark as edge-start
          startedFromEdge = false;
          maybeTrack = false;
          setSwipeAnimating(false);
          setSwipeActive(true);
        } else {
          return; // not enough horizontal intent yet
        }
      }

      if (!tracking) return;

      e.preventDefault();
      setSwipeDx(dx);
    }

    function onTouchEnd(e: TouchEvent) {
      if (!tracking) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - startX;
      tracking = false;
      // reset startedFromEdge so subsequent gestures are independent
      const W = window.innerWidth;
      const threshold = Math.min(W * 0.25, 140);
      const now = performance.now();
      const dt = Math.max(8, now - touchStartTime); // ms
      const velocity = (dx / dt) * 1000; // px/sec (signed)

      // iOS-like heuristics: complete if distance exceeds ~18% of width
      // OR a fast flick (velocity + minimal distance). Only complete
      // when gesture started from edge and menu isn't open.
      const completeRight =
        startedFromEdge && (dx > W * 0.18 || (dx > W * 0.06 && velocity > 900));
      const completeLeft =
        startedFromEdge && (dx < -W * 0.18 || (dx < -W * 0.06 && velocity < -900));
      // complete to the right: go back to Home (only if edge-start)
      if (completeRight && screen !== "home") {
        // complete the transition
        setSwipeAnimating(true);
        setSwipeDx(window.innerWidth);
        window.setTimeout(() => {
          setSwipeAnimating(false);
          setSwipeActive(false);
          setSwipeDx(0);
          setScreen("home");
        }, 220);
        // complete to the left: if on Home, go to Gallery (intuitive)
      } else if (completeLeft && screen === "home") {
        setSwipeAnimating(true);
        setSwipeDx(-window.innerWidth);
        window.setTimeout(() => {
          setSwipeAnimating(false);
          setSwipeActive(false);
          setSwipeDx(0);
          setScreen("gallery");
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
      /* Remove rect-like background during interactive swipe: avoid
         box-shadow and border-radius so the root background remains
         continuous and no visible rounded rect appears. Keep transform
         only for the motion effect. */
      boxShadow: "none",
      borderRadius: 0,
      overflow: "visible",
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

        {createPortal(
          <Dock
            memoryMode={memoryMode}
            unlocked={state.unlocked}
            onTap={(k) => tapIcon(k)}
            active={screen}
            onHome={() => setScreen("home")}
          />,
          document.body,
        )}

        {/* Settings screen rendered as a standalone portal so it isn't affected by
            transformed ancestors and can support slide-to-close gestures. */}
        {createPortal(
          <SettingsScreen
            open={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            onClearData={() => {
              setResetPw("");
              setResetStatus("idle");
              setResetShake(false);
              setResetOpen(true);
              setSettingsOpen(false);
            }}
          />,
          document.body,
        )}

        {/* Reset Password Modal */}
        <BlurModal
          open={resetOpen}
          title="Only for developer"
          onClose={() => setResetOpen(false)}
          variant="alert"
          shake={resetShake}
          buttons={[
            {
              label: "Cancel",
              role: "cancel",
              onPress: () => setResetOpen(false),
            },
            {
              label: "Reset",
              role: "destructive",
              onPress: async () => {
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
              <div className="mt-2 text-[13px] text-red-500 text-center">
                Access Denied
              </div>
            )}
            {resetStatus === "ok" && (
              <div className="mt-2 text-[13px] text-green-600 text-center">
                Reset Complete
              </div>
            )}
          </div>
        </BlurModal>

        {/* Password Modal for camera/gallery/checkin/etc. */}
        <BlurModal
          open={pwOpen}
          title={pwFor ? `Unlock ${pwFor}` : "Enter password"}
          onClose={() => setPwOpen(false)}
          variant="alert"
          shake={shake}
          buttons={[
            {
              label: "Cancel",
              role: "cancel",
              onPress: () => setPwOpen(false),
            },
            { label: "OK", role: "default", onPress: () => handlePasswordOK() },
          ]}
        >
          <div className={classNames("transition")}>
            <input
              value={pwValue}
              onChange={(e) => setPwValue(e.target.value)}
              className="w-full rounded-xl px-4 py-3 bg-zinc-100 text-base outline-none focus:bg-zinc-200/50 transition"
              placeholder="Password"
              type={
                pwFor === "checkIn" || pwFor === "camera" ? "text" : "password"
              }
              inputMode="text"
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
            />
            {pwStatus === "bad" && (
              <div className="mt-2 text-[13px] text-red-500 text-center">
                Access Denied
              </div>
            )}
          </div>
        </BlurModal>

        {/* Photo Preview */}
        {preview && (
          <PhotoPreview
            preview={preview}
            photos={photos}
            memoryMode={memoryMode}
            closePreview={closePreview}
            deletePhoto={deletePhoto}
            photoNote={state.photoNotes[preview.id] || ""}
            onChangeNote={setPhotoNote}
            onSelectPhoto={async (id: string) => {
              // switch preview to another photo id (revoking previous blobUrl)
              try {
                if (preview?.blobUrl) URL.revokeObjectURL(preview.blobUrl);
              } catch {}
              const rec = await idbGetPhoto(id);
              if (!rec) return;
              const url = URL.createObjectURL(rec.blob);
              setPreview({ kind: "photo", id: rec.id, blobUrl: url });
            }}
            formatTS={formatTS}
          />
        )}

        <BlurModal
          open={!!confirm}
          title={confirm?.title || ""}
          onClose={() => setConfirm(null)}
          variant="alert"
          buttons={[
            {
              label: "Confirm",
              role: "default",
              onPress: () => {
                confirm?.onConfirm();
                setConfirm(null);
              },
            },
          ]}
        >
          {confirm?.text}
        </BlurModal>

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
