import { useAtom, useAtomMount } from "@effect/atom-react";
import { useCallback, useEffect } from "react";
import {
  connectionAtom,
  unwatchedAtom,
  watchingAtom,
} from "../lib/live/live-atoms";
import { Sharing, WatchingEvent } from "../lib/live/watching";
import { usePageVisible } from "./usePageVisible";

/**
 * Where the people of a sortie are, as they move, and one's own position to
 * share. It is connected only while someone looks, or shares.
 */
export function useLivePositions(token: string, isWanted: boolean) {
  const [{ people, link, sharing }, tell] = useAtom(watchingAtom(token));
  const isVisible = usePageVisible();
  const isOpen = Sharing.$is("On")(sharing) || (isWanted && isVisible);
  useAtomMount<unknown>(isOpen ? connectionAtom(token) : unwatchedAtom);

  const start = useCallback(() => tell(WatchingEvent.Start()), [tell]);
  const stop = useCallback(() => tell(WatchingEvent.Stop()), [tell]);
  // A page that is kept to go back to must not go on sharing.
  useEffect(() => {
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
    };
  }, [stop]);

  return { people, link, sharing, start, stop };
}
