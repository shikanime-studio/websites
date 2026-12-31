import type {
  LivePerson,
  LivePosition,
} from "@shikanime-studio/sorties-sdk/live";
import type { LiveLink } from "../lib/live/live-link";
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

interface Connection {
  readonly token: string;
  readonly isSharing: boolean;
  /** Whether this device shared before, which the server may still show. */
  readonly hasSharedRef: { current: boolean };
  readonly onPeople: LiveLink["onPeople"];
  readonly onState: LiveLink["onState"];
  /** Why it can't share. */
  readonly onUnshared: (why: "denied" | "refused") => void;
}

/** Follows everyone, and one's own position to share it. Gives how to end. */
function connect({ isSharing, hasSharedRef, token, ...on }: Connection) {
  const mine = isSharing
    ? Effect.runSync(SubscriptionRef.make(Option.none<LivePosition>()))
    : null;
  const running = Effect.runFork(
    keepLive({
      url: addressOf(token),
      mine,
      since: Date.now(),
      hasStopped: hasSharedRef.current,
      onPeople: on.onPeople,
      onState: on.onState,
      onRefused: () => {
        on.onUnshared("refused");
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
        on.onUnshared("denied");
      },
    });
  return () => {
    end?.();
    Effect.runFork(Fiber.interrupt(running));
  };
}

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
    return connect({
      ...{ token, isSharing, hasSharedRef },
      onPeople: setPeople,
      onState: setLink,
      onUnshared: setSharing,
    });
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
