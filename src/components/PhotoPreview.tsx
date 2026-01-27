import React, { useEffect, useMemo, useRef, useState } from "react";
import { useModal } from "../contexts/ModalContext";

type PhotoRecord = { id: string; at: number; blob: Blob };

export default function PhotoPreview({
  preview,
  photos,
  memoryMode,
  closePreview,
  deletePhoto,
  onSelectPhoto,
  photoNote,
  onChangeNote,
  formatTS,
}: {
  preview: { kind: "photo" | "ticket"; id: string; blobUrl: string } | null;
  photos: PhotoRecord[];
  memoryMode: boolean;
  closePreview: () => void;
  deletePhoto: (id: string) => any;
  onSelectPhoto?: (id: string) => any;
  photoNote?: string;
  onChangeNote?: (photoId: string, note: string) => void;
  formatTS: (ts: number) => string;
}) {
  const modal = useModal();
  const formatPhotoDate = (timestamp: number) => {
    const photoDate = new Date(timestamp);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const resetTime = (d: Date) => {
      d.setHours(0, 0, 0, 0);
      return d;
    };

    const photoDay = resetTime(new Date(photoDate));
    const todayDay = resetTime(new Date(today));
    const yesterdayDay = resetTime(new Date(yesterday));

    const timeStr = photoDate.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    });

    if (photoDay.getTime() === todayDay.getTime()) {
      return `Today, ${timeStr}`;
    } else if (photoDay.getTime() === yesterdayDay.getTime()) {
      return `Yesterday, ${timeStr}`;
    } else {
      return photoDate.toLocaleString(undefined, {
        month: "short",
        day: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    }
  };

  if (!preview) return null;

  const startRef = useRef<{ x: number; y: number } | null>(null);
  const dxRef = useRef(0);
  const dyRef = useRef(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const backgroundRef = useRef<HTMLDivElement | null>(null);

  const [animating, setAnimating] = useState(false);
  const gestureModeRef = useRef<"h" | "v" | null>(null); // horizontal / vertical

  const index = useMemo(
    () => photos.findIndex((p) => p.id === preview.id),
    [photos, preview.id],
  );

  const canGoPrev = index > 0;
  const canGoNext = index >= 0 && index < photos.length - 1;

  // Prevent body scrolling while preview is open
  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevBodyOverflow;
    };
  }, []);

  const applyTransform = () => {
    const c = containerRef.current;
    const bg = backgroundRef.current;
    if (!c || !bg) return;

    const dx = dxRef.current;
    const dy = dyRef.current;
    const mode = gestureModeRef.current;

    if (mode === "v") {
      const opacity = Math.max(0, 1 - Math.abs(dy) / 300);
      c.style.transform = `translate3d(0, ${dy}px, 0)`;
      c.style.opacity = `${opacity}`;
      bg.style.backgroundColor = `rgba(0, 0, 0, ${Math.max(0, 0.4 * opacity)})`;
    } else if (mode === "h") {
      c.style.transform = `translate3d(${dx}px, 0, 0)`;
      c.style.opacity = "1";
      bg.style.backgroundColor = `rgba(0, 0, 0, 0.4)`;
    } else {
      c.style.transform = `translate3d(0, 0, 0)`;
      c.style.opacity = "1";
      bg.style.backgroundColor = `rgba(0, 0, 0, 0.4)`;
    }
  };

  const setNoTransition = () => {
    if (containerRef.current) containerRef.current.style.transition = "none";
    if (backgroundRef.current) backgroundRef.current.style.transition = "none";
  };

  const snapBack = () => {
    setAnimating(true);

    if (containerRef.current) {
      containerRef.current.style.transition =
        "transform 220ms cubic-bezier(0.4, 0, 0.2, 1), opacity 220ms cubic-bezier(0.4, 0, 0.2, 1)";
      containerRef.current.style.transform = "translate3d(0, 0, 0)";
      containerRef.current.style.opacity = "1";
    }

    if (backgroundRef.current) {
      backgroundRef.current.style.transition =
        "background-color 220ms cubic-bezier(0.4, 0, 0.2, 1)";
      backgroundRef.current.style.backgroundColor = "rgba(0, 0, 0, 0.4)";
    }

    window.setTimeout(() => {
      if (containerRef.current) containerRef.current.style.transition = "";
      if (backgroundRef.current) backgroundRef.current.style.transition = "";
      setAnimating(false);
    }, 240);

    dxRef.current = 0;
    dyRef.current = 0;
    gestureModeRef.current = null;
  };

  const animateOffscreenAndSwitch = (direction: "prev" | "next") => {
    if (!onSelectPhoto) return snapBack();

    const targetId =
      direction === "prev" ? photos[index - 1]?.id : photos[index + 1]?.id;

    if (!targetId) return snapBack();

    setAnimating(true);

    const offX = direction === "prev" ? window.innerWidth : -window.innerWidth;

    if (containerRef.current) {
      containerRef.current.style.transition = "transform 180ms ease-out";
      containerRef.current.style.transform = `translate3d(${offX}px, 0, 0)`;
    }

    window.setTimeout(() => {
      onSelectPhoto(targetId);

      // instantly reset position to opposite side for a nice "carousel" feel
      if (containerRef.current) {
        containerRef.current.style.transition = "none";
        containerRef.current.style.transform = `translate3d(${-offX}px, 0, 0)`;
      }

      requestAnimationFrame(() => {
        if (containerRef.current) {
          containerRef.current.style.transition = "transform 180ms ease-out";
          containerRef.current.style.transform = "translate3d(0, 0, 0)";
        }
      });

      window.setTimeout(() => {
        if (containerRef.current) containerRef.current.style.transition = "";
        setAnimating(false);
        dxRef.current = 0;
        dyRef.current = 0;
        gestureModeRef.current = null;
      }, 200);
    }, 180);
  };

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    startRef.current = { x: t.clientX, y: t.clientY };
    dxRef.current = 0;
    dyRef.current = 0;
    gestureModeRef.current = null;

    setNoTransition();
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (!startRef.current) return;

    const t = e.touches[0];
    const ddx = t.clientX - startRef.current.x;
    const ddy = t.clientY - startRef.current.y;

    // Decide gesture mode
    if (!gestureModeRef.current) {
      if (Math.abs(ddy) > Math.abs(ddx) && Math.abs(ddy) > 6) {
        gestureModeRef.current = "v";
      } else if (Math.abs(ddx) > Math.abs(ddy) && Math.abs(ddx) > 6) {
        gestureModeRef.current = "h";
      } else {
        return;
      }
    }

    if (gestureModeRef.current === "v") {
      // allow down; rubber-band up
      dyRef.current = ddy > 0 ? ddy : ddy * 0.2;
      dxRef.current = 0;
      applyTransform();
      e.stopPropagation();
      return;
    }

    if (gestureModeRef.current === "h") {
      // rubber-band at ends
      let x = ddx;

      if ((x > 0 && !canGoPrev) || (x < 0 && !canGoNext)) {
        x *= 0.25;
      }

      dxRef.current = x;
      dyRef.current = 0;
      applyTransform();
      e.stopPropagation();
    }
  };

  const onTouchEnd = () => {
    const mode = gestureModeRef.current;
    const dx = dxRef.current;
    const dy = dyRef.current;

    startRef.current = null;

    // Vertical: swipe down to close
    if (mode === "v") {
      const THRESHOLD = 100;

      if (dy > THRESHOLD) {
        setAnimating(true);

        if (containerRef.current) {
          containerRef.current.style.transition =
            "transform 250ms ease-out, opacity 250ms ease-out";
          containerRef.current.style.transform = `translate3d(0, ${window.innerHeight}px, 0)`;
          containerRef.current.style.opacity = "0";
        }
        if (backgroundRef.current) {
          backgroundRef.current.style.transition =
            "background-color 250ms ease-out";
          backgroundRef.current.style.backgroundColor = "rgba(0, 0, 0, 0)";
        }
        window.setTimeout(() => closePreview(), 250);
        return;
      }

      snapBack();
      return;
    }

    // Horizontal: switch photo
    if (mode === "h") {
      const TH = 80;

      if (dx > TH && canGoPrev) {
        animateOffscreenAndSwitch("prev");
        return;
      }
      if (dx < -TH && canGoNext) {
        animateOffscreenAndSwitch("next");
        return;
      }

      snapBack();
      return;
    }

    snapBack();
  };

  return (
    <div
      ref={backgroundRef}
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-2xl flex items-center justify-center p-4"
      style={{ pointerEvents: animating ? "none" : "auto" }}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div
        ref={containerRef}
        className="max-w-[900px] w-full will-change-transform"
        style={{ touchAction: "none" }}
        onTouchStart={(e) => {
          onTouchStart(e);
          e.stopPropagation();
        }}
        onTouchMove={(e) => {
          onTouchMove(e);
          e.stopPropagation();
        }}
        onTouchEnd={(e) => {
          onTouchEnd();
          e.stopPropagation();
        }}
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
        }}
        onMouseDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
        }}
      >
        <div className="bg-black rounded-md overflow-hidden">
          <img
            src={preview.blobUrl}
            alt="Preview"
            className="mx-auto block w-full h-auto object-contain select-none"
            style={{ maxHeight: "80vh" }}
            draggable={false}
          />
        </div>

        {!memoryMode && preview.kind === "photo" && (
          <div className="mt-3 flex justify-between items-center">
            <div className="text-white/60 text-sm px-3 py-1">
              {formatPhotoDate(
                photos.find((p) => p.id === preview.id)?.at || Date.now(),
              )}
            </div>

            <button
              className={
                "text-red-400 px-3 py-1 hover:text-red-300 active:text-red-500 transition-colors"
              }
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
              }}
              onMouseDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
              }}
              onTouchStart={(e) => {
                e.stopPropagation();
                e.preventDefault();
              }}
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
                modal.openConfirm({
                  title: "Delete photo",
                  text: "Are you sure you want to delete this photo?",
                  onConfirm: async () => {
                    await deletePhoto(preview.id);
                  },
                });
              }}
            >
              Delete
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
