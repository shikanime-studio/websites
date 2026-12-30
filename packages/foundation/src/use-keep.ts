import type * as Copies from "@shikanime-studio/sdk/copies";
import { Effect } from "effect";
import { useEffect, useEffectEvent } from "react";

/**
 * Keeps what a loader read. On the first page of a visit it ran on the server,
 * which can't put anything on the device.
 */
export function useKeep<A>(copy: Copies.Copy<A>, value: A): void {
  const keep = useEffectEvent((read: A) => {
    Effect.runFork(copy.write(read));
  });
  useEffect(() => {
    keep(value);
  }, [value]);
}
