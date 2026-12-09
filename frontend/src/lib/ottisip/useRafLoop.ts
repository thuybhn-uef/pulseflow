"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * One requestAnimationFrame loop for a scene. Pauses while the tab is hidden or the
 * element is off-screen; `dt` is clamped to 50 ms so a resumed tab never teleports pets.
 * The callback lives in a ref, so re-renders never restart the loop.
 */
export function useRafLoop(ref: RefObject<Element | null>, cb: (t: number, dt: number) => void, active = true) {
  const cbRef = useRef(cb);
  cbRef.current = cb;

  useEffect(() => {
    if (!active) return;
    const el = ref.current;
    let raf = 0;
    let last = 0;
    let visible = true;
    let t = 0;

    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      t += dt;
      cbRef.current(t, dt);
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (!raf && visible && !document.hidden) {
        last = 0;
        raf = requestAnimationFrame(tick);
      }
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const onVis = () => (document.hidden ? stop() : start());

    const io =
      el && typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(([e]) => {
            visible = e.isIntersecting;
            if (visible) start();
            else stop();
          })
        : null;
    if (io && el) io.observe(el);
    document.addEventListener("visibilitychange", onVis);
    start();
    return () => {
      stop();
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [ref, active]);
}

/** Live `prefers-reduced-motion` flag (the lagoon swims calmer instead of freezing; users asked to keep Otti moving). */
export function useCalmMotion(): RefObject<boolean> {
  const ref = useRef(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    ref.current = mq.matches;
    const on = () => (ref.current = mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return ref;
}
