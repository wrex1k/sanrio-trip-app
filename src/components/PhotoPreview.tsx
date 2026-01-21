import React, { useEffect, useMemo, useRef, useState } from "react";
import IosButton from "./IosButton";

type Preview = { id: string; blobUrl: string };

export default function IosPhotoPreview({
  preview,
  memoryMode,
  closePreview,
  deletePhoto,
  photoNote,
  onChangeNote,
  formatTS,
}: {
  preview: Preview;
  memoryMode: boolean;
  closePreview: () => void;
  deletePhoto: (id: string) => void;
  photoNote: string;
  onChangeNote: (id: string, note: string) => void;
  formatTS: (ts: number) => string;
}) {
  const ts = useMemo(() => {
    const n = Number(preview.id.split("_")[0]);
    return Number.isFinite(n) && n > 0 ? n : Date.now();
  }, [preview.id]);

  // --- zoom / pan state ---
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const [scale, setScale] = useState(1);
  const [tx, setTx] = useState(0);
  const [ty, setTy] = useState(0);

  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, tx: 0, ty: 0 });

  const pinch = useRef<{
    active: boolean;
    startDist: number;
    startScale: number;
    midX: number;
    midY: number;
    startTx: number;
    startTy: number;
  }>({
    active: false,
    startDist: 0,
    startScale: 1,
    midX: 0,
    midY: 0,
    startTx: 0,
    startTy: 0,
  });

  const clamp = (v: number, min: number, max: number) =>
    Math.max(min, Math.min(max, v));

  const getBounds = () => {
    const wrap = wrapRef.current;
    const img = imgRef.current;
    if (!wrap || !img) return { maxX: 0, maxY: 0 };

    const wr = wrap.getBoundingClientRect();
    const ir = img.getBoundingClientRect();

    // "natural" base size is current layout size at scale=1:
    // We compute max pan so image doesn't leave empty space too much.
    const baseW = ir.width / scale;
    const baseH = ir.height / scale;

    const scaledW = baseW * scale;
    const scaledH = baseH * scale;

    const maxX = Math.max(0, (scaledW - wr.width) / 2);
    const maxY = Math.max(0, (scaledH - wr.height) / 2);
    return { maxX, maxY };
  };

  const clampPan = (nextTx: number, nextTy: number, nextScale = scale) => {
    // Temporarily set scale for bounds calc
    const prevScale = scale;
    if (nextScale !== prevScale) {
      // bounds uses `scale` state; simulate by using formula with nextScale
      // We'll compute bounds using DOM rect with current scale,
      // then adjust proportionally (good enough for UX).
    }
    const { maxX, maxY } = getBounds();
    return {
      tx: clamp(nextTx, -maxX, maxX),
      ty: clamp(nextTy, -maxY, maxY),
    };
  };

  const resetView = () => {
    setScale(1);
    setTx(0);
    setTy(0);
  };

  // Close on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePreview();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closePreview]);

  // Prevent background scroll
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // --- pointer helpers ---
  const dist = (a: PointerEvent, b: PointerEvent) => {
    const dx = a.clientX - b.clientX;
    const dy = a.clientY - b.clientY;
    return Math.hypot(dx, dy);
  };

  const activePointers = useRef<Map<number, PointerEvent>>(new Map());

  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLDivElement).setPointerCapture?.(e.pointerId);
    activePointers.current.set(e.pointerId, e.nativeEvent);

    // start drag only if single pointer and zoomed
    if (activePointers.current.size === 1 && scale > 1) {
      setIsDragging(true);
      dragStart.current = { x: e.clientX, y: e.clientY, tx, ty };
    }

    // start pinch
    if (activePointers.current.size === 2) {
      const pts = Array.from(activePointers.current.values());
      const d = dist(pts[0], pts[1]);
      pinch.current.active = true;
      pinch.current.startDist = d;
      pinch.current.startScale = scale;
      pinch.current.startTx = tx;
      pinch.current.startTy = ty;
      pinch.current.midX = (pts[0].clientX + pts[1].clientX) / 2;
      pinch.current.midY = (pts[0].clientY + pts[1].clientY) / 2;
      setIsDragging(false);
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!activePointers.current.has(e.pointerId)) return;
    activePointers.current.set(e.pointerId, e.nativeEvent);

    // pinch zoom
    if (pinch.current.active && activePointers.current.size === 2) {
      const pts = Array.from(activePointers.current.values());
      const d = dist(pts[0], pts[1]);
      const ratio = d / Math.max(1, pinch.current.startDist);
      const nextScale = clamp(pinch.current.startScale * ratio, 1, 4);

      // light "anchor" around pinch midpoint (feels iOS-y)
      const wrap = wrapRef.current?.getBoundingClientRect();
      if (wrap) {
        const cx = pinch.current.midX - (wrap.left + wrap.width / 2);
        const cy = pinch.current.midY - (wrap.top + wrap.height / 2);

        const scaleDelta = nextScale / pinch.current.startScale;
        const nextTx = pinch.current.startTx + cx * (scaleDelta - 1);
        const nextTy = pinch.current.startTy + cy * (scaleDelta - 1);

        setScale(nextScale);
        const clamped = clampPan(nextTx, nextTy, nextScale);
        setTx(clamped.tx);
        setTy(clamped.ty);
      } else {
        setScale(nextScale);
      }
      return;
    }

    // drag pan
    if (isDragging && activePointers.current.size === 1 && scale > 1) {
      const dx = e.clientX - dragStart.current.x;
      const dy = e.clientY - dragStart.current.y;
      const nextTx = dragStart.current.tx + dx;
      const nextTy = dragStart.current.ty + dy;
      const clamped = clampPan(nextTx, nextTy);
      setTx(clamped.tx);
      setTy(clamped.ty);
    }
  };

  const endPointer = (e: React.PointerEvent) => {
    activePointers.current.delete(e.pointerId);
    if (activePointers.current.size < 2) pinch.current.active = false;
    setIsDragging(false);

    // snap back if near 1x
    if (scale < 1.02) resetView();
  };

  const onWheel = (e: React.WheelEvent) => {
    // desktop zoom (ctrl+wheel)
    if (!e.ctrlKey) return;
    e.preventDefault();
    const next = clamp(scale - e.deltaY * 0.002, 1, 4);
    setScale(next);
    if (next === 1) {
      setTx(0);
      setTy(0);
    } else {
      const clamped = clampPan(tx, ty, next);
      setTx(clamped.tx);
      setTy(clamped.ty);
    }
  };

  const onDoubleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (scale > 1) {
      resetView();
      return;
    }
    // zoom into where user double-clicked
    const wrap = wrapRef.current?.getBoundingClientRect();
    if (!wrap) return;

    const targetScale = 2.5;
    const cx = e.clientX - (wrap.left + wrap.width / 2);
    const cy = e.clientY - (wrap.top + wrap.height / 2);

    const nextTx = tx - cx * (targetScale - 1);
    const nextTy = ty - cy * (targetScale - 1);

    setScale(targetScale);
    const clamped = clampPan(nextTx, nextTy, targetScale);
    setTx(clamped.tx);
    setTy(clamped.ty);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/95 backdrop-blur-[2px] animate-[fadeIn_0.2s_ease-out]"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative h-full w-full flex flex-col">
        {/* Top bar */}
        <div className="flex items-center justify-between px-5 pt-[calc(env(safe-area-inset-top)+12px)] pb-3">
          <IosButton
            fullWidth={false}
            onClick={closePreview}
            className="bg-transparent shadow-none text-white"
          >
            Done
          </IosButton>

          {!memoryMode && (
            <IosButton
              fullWidth={false}
              variant="destructive"
              onClick={() => deletePhoto(preview.id)}
              className="bg-transparent shadow-none"
            >
              Delete
            </IosButton>
          )}
        </div>

        {/* Photo area */}
        <div
          ref={wrapRef}
          className="relative flex-1 px-3 pb-2 overflow-hidden touch-none"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endPointer}
          onPointerCancel={endPointer}
          onPointerLeave={endPointer}
          onWheel={onWheel}
          onDoubleClick={onDoubleClick}
        >
          {/* Tap outside image (when not zoomed) closes */}
          <button
            type="button"
            aria-label="Close"
            className="absolute inset-0"
            onClick={() => {
              if (scale === 1) closePreview();
            }}
          />
          <div className="absolute inset-0 flex items-center justify-center">
            <img
              ref={imgRef}
              src={preview.blobUrl}
              alt=""
              draggable={false}
              className="max-h-full max-w-full select-none"
              style={{
                transform: `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`,
                transition:
                  pinch.current.active || isDragging
                    ? "none"
                    : "transform 180ms ease-out",
                willChange: "transform",
                objectFit: "contain",
              }}
            />
          </div>
        </div>

        {/* Bottom "sheet" */}
        <div className="px-4 pb-[calc(env(safe-area-inset-bottom)+18px)]">
          <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-white/20" />
          <div className="text-white/60 text-[13px] mb-3 text-center">
            {formatTS(ts)}
          </div>

          <div className="bg-zinc-900/60 border border-white/10 backdrop-blur-xl rounded-3xl p-4 shadow-[0_20px_80px_rgba(0,0,0,0.6)]">
            <div className="text-white/60 text-[13px] mb-2">Description</div>
            <textarea
              value={photoNote}
              onChange={(e) => onChangeNote(preview.id, e.target.value)}
              className="w-full rounded-2xl bg-zinc-800/50 border border-white/10 text-white px-3 py-3 outline-none text-[15px] placeholder:text-white/40 focus:border-white/20"
              rows={3}
              placeholder="Add a description"
            />
          </div>
        </div>
      </div>

      {/* fadeIn keyframes (if you don't already have them globally) */}
      <style>{`
        @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
      `}</style>
    </div>
  );
}
