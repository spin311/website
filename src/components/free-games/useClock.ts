import { useEffect, useState } from "react";

const CLOCK_TICK_MS = 60_000;

export type Clock = { now: number; timeZone?: string };

/**
 * The prerendered page shows the list as it was at the build, in UTC. In the browser it moves
 * to the visitor's clock and time zone, which hides games that ended since the build.
 */
export function useClock(updatedAt: string | undefined): Clock {
  const [clock, setClock] = useState<Clock>({
    now: updatedAt ? Date.parse(updatedAt) : 0,
    timeZone: "UTC",
  });
  useEffect(() => {
    const tick = () => setClock({ now: Date.now(), timeZone: undefined });
    tick();
    const timer = window.setInterval(tick, CLOCK_TICK_MS);
    return () => window.clearInterval(timer);
  }, []);
  return clock;
}
