import { Duration } from "effect";
import { useEffect, useState } from "react";
import { PAGE_POLICY } from "../lib/config";

/** The time, which goes on while the page is open. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, Duration.toMillis(PAGE_POLICY.clockEvery));
    return () => {
      clearInterval(timer);
    };
  }, []);
  return now;
}
