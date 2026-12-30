import type {
  LivePerson,
  LivePosition,
} from "@shikanime-studio/sorties-sdk/live";
import { Effect, Fiber, Option, SubscriptionRef } from "effect";
import { layerWebSocketConstructorGlobal } from "effect/socket/Socket";
import { useCallback, useEffect, useRef, useState } from "react";
import { livePath } from "../lib/live/live-door";
import { keepLive } from "../lib/live/live-link";
import { followPosition } from "../lib/live/share";
import { usePageVisible } from "./usePageVisible";

/** Whether this device shares, and why it does not when it was asked to. */
export type Sharing = "denied" | "off" | "on" | "refused";

const addressOf = (token: string): string => {
  const url = new URL(livePath(token), window.location.href);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.href;
};

/**
 * Where the people of a sortie are, as they move, and one's own position to
 * share. It is connected only while someone looks, or shares.
 */
export function useLivePositions(token: string, isWanted: boolean) {
  const [sharing, setSharing] = useState<Sharing>("off");
  const [people, setPeople] = useState<readonly LivePerson[]>([]);
  const [link, setLink] = useState<"live" | "lost" | "opening">("opening");
  const hasSharedRef = useRef(false);
  const isSharing = sharing === "on";
  const isVisible = usePageVisible();
  const isOpen = isSharing || (isWanted && isVisible);

  useEffect(() => {
    if (!isOpen) return;
    const mine = isSharing
      ? Effect.runSync(SubscriptionRef.make(Option.none<LivePosition>()))
      : null;
    const running = Effect.runFork(
      keepLive({
        url: addressOf(token),
        mine,
        hasStopped: hasSharedRef.current,
        onPeople: setPeople,
        onState: setLink,
        onRefused: () => {
          setSharing("refused");
        },
      }).pipe(Effect.provide(layerWebSocketConstructorGlobal)),
    );
    const end =
      mine &&
      followPosition({
        geolocation: navigator.geolocation,
        onPosition: (position) => {
          hasSharedRef.current = true;
          Effect.runSync(SubscriptionRef.set(mine, Option.some(position)));
        },
        onDenied: () => {
          setSharing("denied");
        },
      });
    return () => {
      end?.();
      Effect.runFork(Fiber.interrupt(running));
    };
  }, [isOpen, isSharing, token]);

  const stop = useCallback(() => {
    setSharing("off");
    // At once, and not when the server says so.
    setPeople((all) => all.filter(({ whose }) => whose !== "mine"));
  }, []);

  // A page that is kept to go back to must not go on sharing.
  useEffect(() => {
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
    };
  }, [stop]);

  const start = useCallback(() => {
    setSharing("on");
  }, []);

  return { people, link, sharing, start, stop };
}
