import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import JSZip from "jszip";
import BlurModal from "./components/BlurModal";
import SettingsScreen from "./components/SettingsScreen";
import EmailView from "./components/EmailView";
// ...existing code...
import MemoriesScreen from "./components/MemoriesScreen";
import EditorView from "./components/EditorView";
import SidequestView from "./components/SidequestView";
import PhotoPreview from "./components/PhotoPreview";
import GalleryScreen from "./components/GalleryScreen";
import HomeScreen from "./components/HomeScreen";
import TicketsScreen from "./components/TicketsScreen";
import Dock from "./components/Dock";
import Toast from "./components/Toast";
import NavigationProvider, { useNavigation } from "./navigation/navigation";
import { ModalProvider, useModal } from "./contexts/ModalContext";
import useGlobalSwipe from "./utils/useGlobalSwipe";
import {
  AppState,
  PhotoRecord,
  UnlockKey,
  formatTS,
  WALLPAPERS,
} from "./shared";

// Minimal local helpers and defaults (restored after navigation refactor)
const LS_KEY = "sanrio_trip_state_v1";

const defaultState: AppState = {
  introDone: false,
  unlocked: {
    camera: false,
    gallery: false,
    checkIn: false,
    checkOut: false,
    sidequest: false,
    memories: false,
    export: false,
    tickets: true,
    settings: false,
    game: false,
  },
  checkInAt: null,
  checkOutAt: null,
  tripEvents: [],
  photoNotes: {},
  confirmedTickets: {},
  emailMessages: [],
};

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as Partial<AppState>;
        // Merge top-level keys with defaults, and merge `unlocked` specifically
        return {
          ...defaultState,
          ...parsed,
          unlocked: {
            ...defaultState.unlocked,
            ...(parsed.unlocked || {}),
            // Ensure tickets are unlocked by default regardless of older saved state
            tickets: true,
          },
        } as AppState;
      } catch {
        return defaultState;
      }
    }
    return defaultState;
  } catch {
    return defaultState;
  }
}

export default function App() {
  return (
    <NavigationProvider>
      <ModalProvider>
        <AppInner />
      </ModalProvider>
    </NavigationProvider>
  );
}

// Small local helpers (IDB helpers, state save, simple utilities)
const DB_NAME = "sanrio_trip_db";
const STORE = "photos";

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE))
        db.createObjectStore(STORE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetAllPhotos(): Promise<PhotoRecord[]> {
  const db = await openDB();
  const res = await new Promise<PhotoRecord[]>((resolve, reject) => {
    try {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => resolve((req.result as PhotoRecord[]) || []);
      req.onerror = () => reject(req.error);
    } catch (e) {
      reject(e);
    }
  });
  db.close();
  return res;
}

async function idbPutPhoto(rec: PhotoRecord) {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    try {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(rec);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    } catch (e) {
      reject(e);
    }
  });
  db.close();
}

function formatFilename(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}_${String(d.getHours()).padStart(2, "0")}-${String(
    d.getMinutes(),
  ).padStart(2, "0")}.jpg`;
}

function saveState(s: AppState) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(s));
  } catch {}
}

function normalizePass(s: string) {
  return (s || "").toString().trim().toLowerCase();
}

const CAMERA_PIN = "20040260129";
const SIDEQUESTS_PIN = "iPaw OS";
const CHECKIN_PIN = "Mimmy";
const RESET_PASS = "resetapp";
const TEXT_PASS = ["open", "unlock"];

function haptic() {
  try {
    if (typeof navigator !== "undefined" && (navigator as any).vibrate)
      (navigator as any).vibrate(10);
  } catch {}
}

function isPhoneWidth() {
  try {
    return typeof window !== "undefined" && window.innerWidth <= 420;
  } catch {
    return true;
  }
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

const ASSETS = {
  wallpaper: "/assets/wallpapers/wall.jpg",
  widget: "/assets/widgets/widget.png",
  icons: {
    camera: "/assets/icons/Camera.png",
    gallery: "/assets/icons/Photos.png",
    checkIn: "/assets/icons/Calendar.png",
    checkOut: "/assets/icons/Clock.png",
    sidequest: "/assets/icons/Magnifier.png",
    memories: "/assets/icons/Notes.png",
    export: "/assets/icons/Files.png",
    settings: "/assets/icons/Settings.png",
  } as Record<string, string>,
};

type Screen =
  | "home"
  | "gallery"
  | "checkout"
  | "memories"
  | "tickets"
  | "sidequest";

function AppInner() {
  const [state, setState] = useState<AppState>(() => loadState());
  useEffect(() => {
    const TICKET_TITLES = [
      "Leopoldov - Šurany",
      "Šurany - Banská Bystrica",
      "Banská Bystrica - Brezno",
    ];
    setState((s) => {
      let changed = false;
      const newEvents = s.tripEvents.map((ev) => {
        try {
          if (ev.type === "arrival" && typeof (ev as any).note === "string") {
            const m = (ev as any).note.match(/^Ticket #(\d+) confirmed$/);
            if (m) {
              const idx = parseInt(m[1], 10);
              const title = TICKET_TITLES[idx];
              if (title) {
                changed = true;
                return { ...ev, note: `"${title}" confirmed` };
              }
            }
          }
        } catch {}
        return ev;
      });
      return changed ? { ...s, tripEvents: newEvents } : s;
    });
  }, []);
  const nav = useNavigation();
  const modal = useModal();
  const [screen, setScreen] = useState<Screen>("home");

  const [resetPw, setResetPw] = useState("");
  const [resetStatus, setResetStatus] = useState<"idle" | "ok" | "bad">("idle");
  const [resetShake, setResetShake] = useState(false);

  const [toast, setToast] = useState<{ text: string; offset?: number } | null>(
    null,
  );
  // Sidequest unlock is persisted in `state.unlocked.sidequest` — no local state needed
  const toastTimer = useRef<number | null>(null);

  const [isMobile, setIsMobile] = useState<boolean>(() => isPhoneWidth());

  // password flow is handled by ModalProvider via useModal
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [photos, setPhotos] = useState<PhotoRecord[]>([]);
  const [photoBlobUrls, setPhotoBlobUrls] = useState<Map<string, string>>(
    new Map(),
  );
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [stopWidget, setStopWidget] = useState<boolean>(() => {
    try {
      return localStorage.getItem("stop_widget") === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("stop_widget", stopWidget ? "1" : "0");
    } catch {}
  }, [stopWidget]);

  const [widgetIndex, setWidgetIndex] = useState<number>(0);
  const BG_LIST = [...WALLPAPERS];
  const [bgIndex, setBgIndex] = useState<number>(() => {
    try {
      const v = localStorage.getItem("bg_index");
      if (v !== null) {
        const parsed = parseInt(v, 10) || 0;
        const max = BG_LIST.length - 1;
        if (parsed < 0) return 0;
        if (parsed > max) return max;
        return parsed;
      }
      return 4; // default to wall5 on first run
    } catch {
      return 4;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("bg_index", String(bgIndex));
    } catch {}
  }, [bgIndex]);
  // Global swipe state (centralized)
  const { swipeDx, swipeActive, swipeAnimating } = useGlobalSwipe(nav);

  const tripActive = !!state.checkInAt && !state.checkOutAt;
  const memoryMode = !!state.checkOutAt;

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
    document.documentElement.style.touchAction = "none";

    if (meta) {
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
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
      }
    };

    const onGesture = (e: Event) => {
      e.preventDefault();
    };

    const onWheel = (e: WheelEvent) => {
      if ((e as any).ctrlKey) e.preventDefault();
    };

    window.addEventListener("touchmove", onTouchMove, { passive: false });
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
  }, [bgIndex]);

  useEffect(() => {
    const currentScreen =
      nav.state.stack
        .slice()
        .reverse()
        .find((s) => s.kind === "screen")?.name || "home";
    if (currentScreen === "memories") {
      document.body.style.overflow = "auto";
      document.documentElement.style.overflow = "auto";
      document.documentElement.style.touchAction = "pan-y";
    } else {
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
      document.documentElement.style.touchAction = "none";
    }
  }, [nav.state.stack]);

  const showToast = (
    t: string | { text: string; duration?: number; offset?: number },
  ) => {
    let text: string;
    let duration = 2000;
    let offset = 150;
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

  // Listen for ticket confirmations from PhotoPreview and show a toast
  useEffect(() => {
    const handler = (e: any) => {
      try {
        const txt = "Successfully confirmed";
        showToast(txt);
      } catch {}
    };
    window.addEventListener("ticketConfirmed", handler as EventListener);
    return () =>
      window.removeEventListener("ticketConfirmed", handler as EventListener);
  }, []);

  const refreshPhotos = async () => {
    const all = await idbGetAllPhotos();
    setPhotos(all);

    // Create blob URLs for all photos immediately
    const urlMap = new Map<string, string>();
    for (const photo of all) {
      const url = URL.createObjectURL(photo.blob);
      urlMap.set(photo.id, url);
    }
    setPhotoBlobUrls(urlMap);
  };

  useEffect(() => {
    refreshPhotos();

    // Cleanup blob URLs on unmount
    return () => {
      photoBlobUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Note: photoBlobUrls dependency intentionally omitted to avoid recreating effect

  const [now, setNow] = useState<Date>(new Date());

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const openPasswordFor = (key: UnlockKey) => {
    modal.openPassword({
      title: key ? `Unlock ${key}` : "Enter password",
      for: key,
      placeholder: "Password",
      validate: (val: string) => {
        const v = normalizePass(val);
        if (key === "camera" || key === "gallery") {
          return v === normalizePass(CAMERA_PIN);
        }
        if (key === "checkIn") {
          // Accept input regardless of case and spaces (e.g. "my melody", "MyMelody", " my melody ")
          const normInput = v.replace(/\s+/g, "");
          const normTarget = normalizePass(CHECKIN_PIN).replace(/\s+/g, "");
          return normInput === normTarget;
        }
        return TEXT_PASS.includes(v);
      },
      onSuccess: async () => {
        if (key === "camera" || key === "gallery") {
          unlock("camera");
          unlock("gallery");
        } else if (key === "checkIn") {
          unlock("checkIn");
          try {
            doCheckIn();
          } catch {}
        } else if (key === "checkOut") {
          unlock("checkOut");
        } else if (key === "memories") {
          unlock("memories");
        } else if (key === "export") {
          unlock("export");
        }
      },
    });
  };

  const unlock = (key: UnlockKey) => {
    setState((s) => ({ ...s, unlocked: { ...s.unlocked, [key]: true } }));
  };

  const tapIcon = (key: UnlockKey) => {
    const k = key as UnlockKey;
    if (
      memoryMode &&
      String(k) !== "memories" &&
      String(k) !== "export" &&
      String(k) !== "tickets" &&
      String(k) !== "settings"
    )
      return;

    if (
      (k === "checkIn" && state.checkInAt) ||
      (k === "checkOut" && state.checkOutAt)
    ) {
      return;
    }

    if (String(k) === "memories" || String(k) === "export") {
      if (!state.checkOutAt) {
        showToast({
          text: "Locked until check-out",
          duration: 3500,
          offset: 130,
        });
        return;
      }
      if (String(k) === "memories") {
        nav.navigate("memories");
        return;
      }
      if (String(k) === "export") {
        openExportConfirm();
        return;
      }
    }

    if (k === "tickets") {
      nav.navigate("tickets");
      return;
    }

    if (k === "settings") {
      nav.open("settings", undefined, "close");
      return;
    }

    if (k === "checkOut" && !state.checkInAt) {
      showToast({ text: "Locked until check-in", duration: 3500, offset: 150 });
      return;
    }

    if (k === "gallery" && !state.unlocked.gallery) {
      showToast({ text: "Unlock camera first", duration: 3000, offset: 150 });
      return;
    }

    const isUnlocked = state.unlocked[k];

    if (!isUnlocked) {
      openPasswordFor(k);
      return;
    }

    if (k === "camera") {
      fileInputRef.current?.click();
      return;
    }
    if (k === "gallery") {
      nav.navigate("gallery");
      return;
    }
    if (k === "checkIn") {
      openPasswordFor("checkIn");
      return;
    }
    if (k === "checkOut") {
      modal.openConfirm({
        title: "Confirm action",
        text: "Save check-out now?",
        onConfirm: () => doCheckOut(),
      });
      return;
    }
    if (k === "memories") {
      nav.navigate("memories");
      return;
    }
    if (k === "export") {
      openExportConfirm();
      return;
    }
  };

  const doCheckIn = () => {
    const at = Date.now();
    nav.closeTop();

    setState((s) => ({
      ...s,
      checkInAt: at,
      unlocked: { ...s.unlocked, checkIn: false, checkOut: true },
      tripEvents: [...s.tripEvents, { type: "checkin", at }],
      emailMessages: [
        ...(s.emailMessages || []),
        {
          id: `email:${at}`,
          at,
          subject: "Predmet: Moja maličká, ale dôležitá úloha 💗",
          body: `Ahojkyyy 🌸

prosím ťa, čaká ťa taká malá-veľká misia ✨  
treba kúpiť 2-korunkový žreb – a ak by bol ružový, bolo by to úplne najviac dokonalé 🎀💕

Ďakujem tiuuu 🐱💗  
S láskou a prajem veľa šťastia,
Mimmy 🌸`,
          read: false,
        },
      ],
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
        tickets: false,
      },
      tripEvents: [...s.tripEvents, { type: "checkout", at }],
    }));
    showToast("Check-out saved");
    window.setTimeout(() => nav.navigate("memories"), 350);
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

    // Add to photos and create blob URL immediately
    setPhotos((p) => [rec, ...p]);
    const url = URL.createObjectURL(blob);
    setPhotoBlobUrls((urls) => new Map(urls).set(id, url));

    showToast("Saved");
  };

  const openPhotoPreview = (id: string) => {
    const url = photoBlobUrls.get(id);
    if (!url) {
      console.warn(`Blob URL not found for photo ${id}`);
      return;
    }
    nav.open("photoPreview", { id, blobUrl: url }, "delegate");
  };

  // Handle uploads coming from GalleryScreen
  useEffect(() => {
    const handler = async (e: any) => {
      try {
        const files: File[] = Array.from(e.detail || []);
        if (!files.length) return;
        const saved: string[] = [];
        for (const file of files) {
          const at = Date.now();
          const id = `${at}_${Math.random().toString(16).slice(2)}`;
          const blob = file.slice(0, file.size, file.type || "image/jpeg");
          const rec = { id, at, blob } as PhotoRecord;
          await idbPutPhoto(rec);
          setState((s) => ({
            ...s,
            tripEvents: [...s.tripEvents, { type: "photo", at, photoId: id }],
          }));
          setPhotos((p) => [rec, ...p]);
          const url = URL.createObjectURL(blob);
          setPhotoBlobUrls((urls) => new Map(urls).set(id, url));
          saved.push(id);
        }
        showToast(`${saved.length} photo(s) uploaded`);
      } catch (err) {
        console.error(err);
        showToast("Upload failed");
      }
    };

    window.addEventListener("galleryUploadFiles", handler as EventListener);
    return () =>
      window.removeEventListener(
        "galleryUploadFiles",
        handler as EventListener,
      );
  }, [setPhotos, photoBlobUrls]);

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

  const openExportConfirm = () => {
    modal.openConfirm({
      title: "Download photos",
      text: "Download all photos from the birthday trip?",
      onConfirm: () => exportZip(),
    });
  };

  const deletePhoto = async (id: string) => {
    await idbDeletePhoto(id);
    setState((s) => ({
      ...s,
      tripEvents: s.tripEvents.filter(
        (e) => !(e.type === "photo" && e.photoId === id),
      ),
    }));

    setPhotos((p) => p.filter((x) => x.id !== id));
    const url = photoBlobUrls.get(id);
    if (url) {
      URL.revokeObjectURL(url);
      setPhotoBlobUrls((urls) => {
        const newMap = new Map(urls);
        newMap.delete(id);
        return newMap;
      });
    }

    showToast("Deleted");
    nav.closeTop();
  };

  const setPhotoNote = (photoId: string, note: string) => {
    setState((s) => ({
      ...s,
      photoNotes: { ...s.photoNotes, [photoId]: note },
    }));
  };

  const clearAllPhotos = async () => {
    try {
      // Revoke all blob URLs before clearing
      photoBlobUrls.forEach((url) => URL.revokeObjectURL(url));
      setPhotoBlobUrls(new Map());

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

    const chosen = BG_LIST[bgIndex];
    const url = chosen ? `url(${chosen})` : "";
    document.documentElement.style.backgroundImage = url;
    document.documentElement.style.backgroundSize = "cover";
    document.documentElement.style.backgroundPosition = "center top";
    document.documentElement.style.backgroundRepeat = "no-repeat";
    document.documentElement.style.backgroundColor = "#fdf2f8";
    document.documentElement.style.minHeight = "100dvh";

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
  }, [bgIndex]);

  useEffect(() => {
    saveState(state);
  }, [state]);

  const contentStyle: React.CSSProperties = (() => {
    const topLayer = nav.state.stack[nav.state.stack.length - 1] || null;
    // When a sheet/overlay is open (settings/editor/etc.), move the sheet itself instead of the background
    if (topLayer?.name === "settings" || topLayer?.kind === "overlay")
      return {};
    if (!swipeActive && !swipeAnimating) return {};
    const w = typeof window !== "undefined" ? window.innerWidth : 375;
    const progress = Math.min(1, swipeDx / w);
    const scale = 1 - progress * 0.02;
    const shadowOpacity = 0.45 * progress;
    return {
      transform: `translateX(${swipeDx}px) scale(${scale})`,
      transition: swipeAnimating ? "transform 200ms ease-out" : "none",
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
          {(() => {
            const currentScreen =
              nav.state.stack
                .slice()
                .reverse()
                .find((s) => s.kind === "screen")?.name || "home";
            return (
              <>
                {currentScreen === "home" && (
                  <HomeScreen
                    state={state}
                    tripActive={tripActive}
                    memoryMode={memoryMode}
                    onTapIcon={tapIcon}
                    onAddMoment={() => nav.open("moment", undefined, "block")}
                    onGoMemories={() => nav.navigate("memories")}
                    onGoSettings={() =>
                      nav.open("settings", undefined, "close")
                    }
                    onGoEmail={() => nav.open("email", undefined, "close")}
                    onGoTickets={() => nav.navigate("tickets")}
                    onOpenEditor={() => nav.open("editor", undefined, "close")}
                    onOpenSidequest={() => {
                      // If sidequest is already unlocked, open directly
                      if (state.unlocked?.sidequest) {
                        nav.open("sidequest", undefined, "close");
                        return;
                      }

                      // Protect Sidequest with a password. Accepts variants like "iPaw OS" / "ipawos" (case-insensitive, spaces ignored).
                      modal.openPassword({
                        title: "Unlock Sidequest",
                        placeholder: "Password",
                        validate: (val: string) => {
                          const norm = normalizePass(val).replace(/\s+/g, "");
                          const target = normalizePass(SIDEQUESTS_PIN).replace(
                            /\s+/g,
                            "",
                          );
                          return norm === target;
                        },
                        onSuccess: async () => {
                          setState((s) => ({
                            ...s,
                            unlocked: {
                              ...(s.unlocked || {}),
                              sidequest: true,
                            },
                          }));
                          nav.open("sidequest", undefined, "close");
                        },
                      });
                    }}
                    sidequestUnlocked={!!state.unlocked?.sidequest}
                    stopWidget={stopWidget}
                    widgetIndex={widgetIndex}
                    setWidgetIndex={setWidgetIndex}
                  />
                )}

                {currentScreen === "gallery" && (
                  <GalleryScreen
                    memoryMode={memoryMode}
                    photos={photos}
                    onBack={() => nav.navigate("home")}
                    onOpenPhoto={(id) => openPhotoPreview(id)}
                  />
                )}

                {currentScreen === "memories" && (
                  <MemoriesScreen
                    memoryMode={memoryMode}
                    events={timelineItems}
                    photoNotes={state.photoNotes}
                    onBack={() => nav.navigate("home")}
                    onOpenPhoto={(id) => openPhotoPreview(id)}
                    onEditPhotoNote={(id, note) => setPhotoNote(id, note)}
                    swipeDx={swipeDx}
                    swipeActive={swipeActive}
                    swipeAnimating={swipeAnimating}
                  />
                )}
                {currentScreen === "tickets" && (
                  <TicketsScreen
                    openPreview={(blobUrl: string, id: string) =>
                      nav.open(
                        "photoPreview",
                        { id, blobUrl, kind: "ticket" },
                        "delegate",
                      )
                    }
                    confirmedTickets={state.confirmedTickets}
                    onConfirmTicket={(idx: number, title?: string) =>
                      modal.openConfirm({
                        title: "Confirm ticket",
                        text: "Are you sure you want to confirm this ticket?",
                        onConfirm: () => {
                          const at = Date.now();
                          setState((s) => ({
                            ...s,
                            confirmedTickets: {
                              ...(s.confirmedTickets || {}),
                              [idx]: true,
                            },
                            tripEvents: [
                              ...s.tripEvents,
                              {
                                type: "arrival",
                                at,
                                note: `Ticket ${
                                  title ? `"${title}"` : `#${idx}`
                                } confirmed`,
                              },
                            ],
                          }));
                          try {
                            window.dispatchEvent(
                              new CustomEvent("ticketConfirmed", {
                                detail: { id: `ticket:${idx}` },
                              }),
                            );
                          } catch {}
                          showToast("Ticket confirmed");
                        },
                      })
                    }
                  />
                )}
                {/* Editor is presented as an overlay like Settings */}
              </>
            );
          })()}
        </div>

        {(() => {
          const hasOverlay = nav.state.stack.some((s) => s.kind === "overlay");
          return createPortal(
            <div
              className={
                hasOverlay ? "pointer-events-none" : "pointer-events-auto"
              }
            >
              <Dock
                memoryMode={memoryMode}
                unlocked={state.unlocked}
                onTap={(k) => tapIcon(k)}
                active={
                  nav.state.stack
                    .slice()
                    .reverse()
                    .find((s) => s.kind === "screen")?.name || "home"
                }
                onHome={() => nav.navigate("home")}
              />
            </div>,
            document.body,
          );
        })()}

        {createPortal(
          <div>
            {nav.state.stack
              .filter((s) => s.kind === "overlay")
              .map((layer) => {
                switch (layer.name) {
                  case "settings":
                    return (
                      <SettingsScreen
                        key={layer.id}
                        open={true}
                        onClose={() => nav.closeTop()}
                        swipeDx={swipeDx}
                        swipeActive={swipeActive}
                        swipeAnimating={swipeAnimating}
                        stopWidget={stopWidget}
                        onToggleStopWidget={(v: boolean) => setStopWidget(v)}
                        bgIndex={bgIndex}
                        setBgIndex={setBgIndex}
                        bgCount={BG_LIST.length}
                        onClearData={() => {
                          setResetPw("");
                          setResetStatus("idle");
                          setResetShake(false);
                          nav.open("reset", undefined, "block");
                        }}
                        onOpenAccount={() =>
                          nav.open("account", undefined, "close")
                        }
                      />
                    );
                  // ...existing code...
                  case "reset":
                    return (
                      <BlurModal
                        key={layer.id}
                        open={true}
                        title="Only for developer"
                        onClose={() => nav.closeTop()}
                        variant="alert"
                        shake={resetShake}
                        buttons={[
                          {
                            label: "Cancel",
                            role: "cancel",
                          },
                          {
                            label: "Reset",
                            role: "destructive",
                            onPress: async () => {
                              const v = normalizePass(resetPw);
                              const ok = v === normalizePass(RESET_PASS);
                              if (!ok) {
                                setResetStatus("bad");
                                setResetShake(true);
                                haptic();
                                window.setTimeout(
                                  () => setResetShake(false),
                                  450,
                                );
                                return false;
                              }
                              setResetStatus("ok");
                              localStorage.removeItem(LS_KEY);
                              await clearAllPhotos();
                              setState({
                                ...defaultState,
                                // ensure tickets are returned to an unconfirmed, usable state
                                unlocked: {
                                  ...(defaultState.unlocked || {}),
                                  tickets: true,
                                },
                                confirmedTickets: {},
                              });
                              showToast("App reset");
                              return true;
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
                    );

                  case "email":
                    return (
                      <EmailView
                        key={layer.id}
                        open={true}
                        onClose={() => nav.closeTop()}
                        swipeDx={swipeDx}
                        swipeActive={swipeActive}
                        swipeAnimating={swipeAnimating}
                        messages={state.emailMessages || []}
                        onMarkCompleted={(id: string) => {
                          try {
                            const at = Date.now();
                            setState((s) => {
                              const msgs = s.emailMessages || [];
                              const msg = msgs.find((x) => x.id === id);
                              if (!msg) return s;
                              return {
                                ...s,
                                emailMessages: msgs.filter((x) => x.id !== id),
                                tripEvents: [
                                  ...s.tripEvents,
                                  {
                                    type: "arrival",
                                    at,
                                    note: `Mainquest completed: ${msg.body}`,
                                  },
                                ],
                              };
                            });
                            try {
                              showToast("Mainquest completed");
                              nav.closeTop();
                            } catch {}
                          } catch {}
                        }}
                      />
                    );

                  case "editor":
                    return <EditorView key={layer.id} />;

                  case "photoPreview":
                    return (
                      <PhotoPreview
                        key={layer.id}
                        preview={
                          layer.props
                            ? {
                                kind: layer.props.kind || "photo",
                                id: layer.props.id,
                                blobUrl: layer.props.blobUrl,
                              }
                            : null
                        }
                        photos={photos}
                        memoryMode={memoryMode}
                        closePreview={() => nav.closeTop()}
                        deletePhoto={(id: string) => deletePhoto(id)}
                        photoNote={state.photoNotes[layer.props?.id] || ""}
                        onChangeNote={setPhotoNote}
                        onSelectPhoto={(id: string) => {
                          const url = photoBlobUrls.get(id);
                          if (!url) {
                            console.warn(`Blob URL not found for photo ${id}`);
                            return;
                          }
                          // Replace the top overlay instead of opening a new one
                          nav.replaceTop({
                            id: `overlay:photoPreview:${Math.random()
                              .toString(16)
                              .slice(2)}`,
                            kind: "overlay",
                            name: "photoPreview",
                            props: { id, blobUrl: url, kind: "photo" },
                            policy: "delegate",
                          });
                        }}
                        formatTS={formatTS}
                      />
                    );
                  case "confirm":
                    return (
                      <BlurModal
                        key={layer.id}
                        open={true}
                        title={layer?.props?.title || ""}
                        onClose={() => nav.closeTop()}
                        variant="alert"
                        zIndex="z-60"
                        buttons={[
                          {
                            label: "Confirm",
                            role: "default",
                            onPress: () => {
                              layer?.props?.onConfirm?.();
                              nav.closeTop();
                            },
                          },
                        ]}
                      >
                        {layer?.props?.text}
                      </BlurModal>
                    );
                  case "moment":
                    return (
                      <BlurModal
                        key={layer.id}
                        open={true}
                        title="Add Moment"
                        onClose={() => nav.closeTop()}
                        variant="alert"
                      >
                        <div>Add moment UI</div>
                      </BlurModal>
                    );
                  case "sidequest":
                    return (
                      <SidequestView
                        key={layer.id}
                        onComplete={(desc: string) => {
                          const at = Date.now();
                          setState((s) => ({
                            ...s,
                            tripEvents: [
                              ...s.tripEvents,
                              {
                                type: "arrival",
                                at,
                                note: `Sidequest: ${desc}`,
                              },
                            ],
                          }));
                          showToast("Sidequest completed");
                          nav.closeTop();
                        }}
                      />
                    );
                  default:
                    return null;
                }
              })}
          </div>,
          document.body,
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
