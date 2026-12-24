"use client";
import { useLayoutEffect, useState } from "react";
import { series } from "@/lib/chart-data";

/** The page opens with a past already measured, the same one on the server and in the browser. */
const opened = Date.UTC(2026, 11, 24, 14, 3, 30);

/** Noise between -1 and 1 that is the same for the same place. */
const noise = (place: number) => {
  const wave = Math.sin(place * 12.9898) * 43758.5453;
  return (wave - Math.floor(wave)) * 2 - 1;
};

/** An invented measure: two slow waves with noise on them. */
export const signal = (
  index: number,
  { from, swing, seed = 0 }: { from: number; swing: number; seed?: number },
) =>
  Math.max(
    0,
    Math.round(
      from +
        swing *
          (0.55 * Math.sin(index / 19 + seed) +
            0.3 * Math.sin(index / 6.1 + seed * 2) +
            0.18 * noise(index + seed * 100)),
    ),
  );

/**
 * A clock that ticks as a feed would. It gives the time and the place of the last points, so a page that
 * slept in a background tab has them all when it wakes.
 */
export function useFeed(count: number, step = 1000) {
  const [{ start, head }, setFeed] = useState({
    start: opened - count * step,
    head: count,
  });
  // Before the first paint, so no chart shows the time the server drew.
  useLayoutEffect(() => {
    const start = Date.now() - count * step;
    const tick = () =>
      setFeed({ start, head: Math.floor((Date.now() - start) / step) });
    tick();
    const timer = window.setInterval(tick, step);
    return () => window.clearInterval(timer);
  }, [count, step]);
  return series(count, (index) => {
    const place = head - count + 1 + index;
    return { place, time: start + place * step };
  });
}
