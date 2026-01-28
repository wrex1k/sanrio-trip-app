import { useEffect, useRef, useState } from "react";

// Hook that manages global edge/center swipe gestures for back/navigation
export default function useGlobalSwipe(nav: any) {
  const [swipeDx, setSwipeDx] = useState(0);
  const [swipeActive, setSwipeActive] = useState(false);
  const [swipeAnimating, setSwipeAnimating] = useState(false);
  const swipeDxRef = useRef(0);
  const swipeRafRef = useRef<number | null>(null);

  const scheduleSwipeDx = (v: number) => {
    swipeDxRef.current = v;
    if (swipeRafRef.current != null) return;
    swipeRafRef.current = window.requestAnimationFrame(() => {
      swipeRafRef.current = null;
      setSwipeDx(swipeDxRef.current);
    });
  };

  const setSwipeDxImmediate = (v: number) => {
    swipeDxRef.current = v;
    if (swipeRafRef.current != null) {
      window.cancelAnimationFrame(swipeRafRef.current);
      swipeRafRef.current = null;
    }
    setSwipeDx(v);
  };

  useEffect(() => {
    let startX = 0;
    let startY = 0;
    let tracking = false;
    const EDGE = 28;
    let maybeTrack = false;
    let startedFromEdge = false;
    let touchStartTime = 0;

    function resetSwipe() {
      tracking = false;
      maybeTrack = false;
      setSwipeActive(false);
      scheduleSwipeDx(0);
    }

    const getTop = () => nav.state.stack[nav.state.stack.length - 1] || null;
    const getCurrentScreen = () =>
      nav.state.stack
        .slice()
        .reverse()
        .find((s: any) => s.kind === "screen")?.name || "home";

    function onTouchStart(e: TouchEvent) {
      const top = getTop();
      if (top?.policy === "delegate" || top?.policy === "block") return;

      const t = e.touches[0];
      startX = t.clientX;
      startY = t.clientY;
      touchStartTime = performance.now();

      const currentScreen = getCurrentScreen();

      if (top?.name === "settings" || top?.name === "email") {
        tracking = startX <= EDGE;
        startedFromEdge = tracking;
        maybeTrack = true;
        if (tracking) {
          setSwipeAnimating(false);
          setSwipeActive(true);
        }
        return;
      }

      // For memories behave like settings: only allow left-edge swipes to start
      // so back-swipe is consistent with settings sheet behavior.
      if (getCurrentScreen() === "memories") {
        tracking = startX <= EDGE;
        startedFromEdge = tracking;
        maybeTrack = true;
        if (tracking) {
          setSwipeAnimating(false);
          setSwipeActive(true);
        }
        return;
      }

      // For tickets view only allow swipes started from the left edge
      if (currentScreen === "tickets") {
        tracking = startX <= EDGE;
        startedFromEdge = tracking;
        maybeTrack = true;
        if (tracking) {
          setSwipeAnimating(false);
          setSwipeActive(true);
        }
        return;
      }

      if (
        top?.name === "editor" ||
        top?.name === "sidequest" ||
        currentScreen === "editor" ||
        currentScreen === "sidequest"
      ) {
        tracking = startX <= EDGE;
        startedFromEdge = tracking;
        maybeTrack = true;
        if (tracking) {
          setSwipeAnimating(false);
          setSwipeActive(true);
        }
        return;
      }

      if (currentScreen === "gallery") {
        // Allow promotion from center (maybeTrack=true) so back-swipe can start away from edge
        tracking = startX <= EDGE;
        startedFromEdge = tracking;
        maybeTrack = true;
        if (tracking) {
          setSwipeAnimating(false);
          setSwipeActive(true);
        }
        return;
      }

      // If there's an overlay on top (settings/editor/etc.), only allow
      // left-edge swipes to start (so overlays close only via back swipe).
      if (top && top.kind === "overlay") {
        tracking = startX <= EDGE;
        startedFromEdge = tracking;
        maybeTrack = true;
        if (tracking) {
          setSwipeAnimating(false);
          setSwipeActive(true);
        }
        return;
      }

      tracking = startX <= EDGE || startX >= window.innerWidth - EDGE;
      startedFromEdge = tracking;
      maybeTrack = !tracking;
      if (tracking) {
        setSwipeAnimating(false);
        setSwipeActive(true);
      }
    }

    function onTouchMove(e: TouchEvent) {
      const top = getTop();
      if (top?.policy === "delegate") {
        resetSwipe();
        return;
      }

      if (!tracking && maybeTrack) {
        const t = e.touches[0];
        const dx = t.clientX - startX;
        const dy = Math.abs(t.clientY - startY);
        if (Math.abs(dx) > 8 && Math.abs(dx) > dy * 1.2) {
          // For settings and tickets only allow promotion on rightward swipes
          const currentScreen = getCurrentScreen();
          if (
            (top?.name === "settings" ||
              top?.name === "email" ||
              currentScreen === "tickets" ||
              currentScreen === "memories") &&
            dx <= 0
          ) {
            return;
          }
          tracking = true;
          // If promoted from maybeTrack while settings is top or we're on gallery,
          // treat as startedFromEdge so the swipe can complete.
          startedFromEdge =
            top?.name === "settings" ||
            top?.name === "email" ||
            currentScreen === "gallery" ||
            currentScreen === "tickets" ||
            currentScreen === "memories" ||
            top?.name === "editor" ||
            top?.name === "sidequest";
          maybeTrack = false;
          setSwipeAnimating(false);
          setSwipeActive(true);
        } else {
          return;
        }
      }

      if (!tracking) return;

      const t = e.touches[0];
      const dx = t.clientX - startX;
      const dy = Math.abs(t.clientY - startY);

      if (dy > 30 && dy > Math.abs(dx) * 0.6) {
        resetSwipe();
        return;
      }

      const currentScreen = getCurrentScreen();
      if (
        top?.name === "settings" ||
        top?.name === "email" ||
        currentScreen === "gallery" ||
        currentScreen === "tickets" ||
        currentScreen === "memories" ||
        top?.name === "editor" ||
        top?.name === "sidequest"
      ) {
        if (dx < 0) {
          e.preventDefault();
          scheduleSwipeDx(0);
          return;
        }
        e.preventDefault();
        scheduleSwipeDx(dx);
        return;
      }

      e.preventDefault();
      scheduleSwipeDx(dx);
    }

    function onTouchEnd(e: TouchEvent) {
      const top = getTop();
      if (top?.policy === "delegate") {
        resetSwipe();
        return;
      }
      if (!tracking) return;

      const t = e.changedTouches[0];
      const dx = t.clientX - startX;

      tracking = false;
      maybeTrack = false;

      const W = window.innerWidth;
      const now = performance.now();
      const dt = Math.max(8, now - touchStartTime);
      const velocity = (dx / dt) * 1000;

      const completeRight =
        startedFromEdge && (dx > W * 0.18 || (dx > W * 0.06 && velocity > 900));
      const completeLeft =
        startedFromEdge &&
        (dx < -W * 0.18 || (dx < -W * 0.06 && velocity < -900));

      const currentScreen = getCurrentScreen();

      if (top?.name === "settings" || top?.name === "email") {
        if (completeRight) {
          setSwipeAnimating(true);
          setSwipeDxImmediate(window.innerWidth);
          window.setTimeout(() => {
            setSwipeAnimating(false);
            setSwipeActive(false);
            setSwipeDxImmediate(0);
            nav.closeTop();
          }, 220);
        } else {
          setSwipeAnimating(true);
          setSwipeDxImmediate(0);
          window.setTimeout(() => {
            setSwipeAnimating(false);
            setSwipeActive(false);
          }, 200);
        }
        return;
      }

      if (currentScreen === "gallery") {
        if (completeRight) {
          setSwipeAnimating(true);
          setSwipeDxImmediate(window.innerWidth);
          window.setTimeout(() => {
            setSwipeAnimating(false);
            setSwipeActive(false);
            setSwipeDxImmediate(0);
            nav.navigate("home");
          }, 220);
        } else {
          setSwipeAnimating(true);
          setSwipeDxImmediate(0);
          window.setTimeout(() => {
            setSwipeAnimating(false);
            setSwipeActive(false);
          }, 200);
        }
        return;
      }

      if (
        top?.name === "editor" ||
        top?.name === "sidequest" ||
        currentScreen === "editor" ||
        currentScreen === "sidequest"
      ) {
        if (completeRight) {
          setSwipeAnimating(true);
          setSwipeDxImmediate(window.innerWidth);
          window.setTimeout(() => {
            setSwipeAnimating(false);
            setSwipeActive(false);
            setSwipeDxImmediate(0);
            nav.closeTop();
          }, 220);
        } else {
          setSwipeAnimating(true);
          setSwipeDxImmediate(0);
          window.setTimeout(() => {
            setSwipeAnimating(false);
            setSwipeActive(false);
          }, 200);
        }
        return;
      }

      if (completeRight && currentScreen !== "home") {
        setSwipeAnimating(true);
        setSwipeDxImmediate(window.innerWidth);
        window.setTimeout(() => {
          setSwipeAnimating(false);
          setSwipeActive(false);
          setSwipeDxImmediate(0);
          nav.navigate("home");
        }, 220);
      } else if (completeLeft && currentScreen === "home") {
        setSwipeAnimating(true);
        setSwipeDxImmediate(-window.innerWidth);
        window.setTimeout(() => {
          setSwipeAnimating(false);
          setSwipeActive(false);
          setSwipeDxImmediate(0);
          nav.navigate("gallery");
        }, 220);
      } else {
        setSwipeAnimating(true);
        setSwipeDxImmediate(0);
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
  }, [nav.state.stack]);

  return { swipeDx, swipeActive, swipeAnimating };
}
