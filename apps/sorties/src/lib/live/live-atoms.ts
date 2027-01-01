import type { LivePosition } from "@shikanime-studio/sorties-sdk/live";
import * as Machine from "@shikanime-studio/std/machine";
import { Effect, Option, SubscriptionRef } from "effect";
import { family, make, setIdleTTL } from "effect/reactivity/Atom";
import { layerWebSocketConstructorGlobal } from "effect/socket/Socket";
import { LIVE_POLICY } from "../config";
import { livePath } from "./live-door";
import { keepLive } from "./live-link";
import { followPosition } from "./share";
import { initial, next, Sharing, WatchingEvent } from "./watching";

const addressOf = (token: string): string => {
  const url = new URL(livePath(token), window.location.href);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.href;
};

/** Who is where on a sortie, and whether this device shares. */
export const watchingAtom = family((_token: string) =>
  Machine.make({ initial, next }),
);

const isSharingAtom = family((token: string) =>
  make((get) => Sharing.$is("On")(get(watchingAtom(token)).sharing)),
);

/** Follows where this device is for as long as its scope is open. */
const following = (tell: (event: WatchingEvent) => void) =>
  Effect.gen(function* () {
    const mine = yield* SubscriptionRef.make(Option.none<LivePosition>());
    const follow = () =>
      followPosition({
        ...LIVE_POLICY,
        geolocation: navigator.geolocation,
        onPosition: (position) => {
          tell(WatchingEvent.Locate());
          Effect.runSync(SubscriptionRef.set(mine, Option.some(position)));
        },
        onDenied: () => tell(WatchingEvent.Unshare({ why: Sharing.Denied() })),
      });
    yield* Effect.acquireRelease(Effect.sync(follow), (end) =>
      Effect.sync(end),
    );
    return mine;
  });

/**
 * Keeps up with a sortie while something reads it, and shares one's own
 * position while that is on. It begins again when that changes, so nothing is
 * shared once it is off, nor once the page is left.
 */
export const connectionAtom = family((token: string) =>
  make((get) => {
    const isSharing = get(isSharingAtom(token));
    const { hasShared } = get.once(watchingAtom(token));
    const tell = (event: WatchingEvent) => get.set(watchingAtom(token), event);
    return Effect.gen(function* () {
      const mine = isSharing ? yield* following(tell) : null;
      yield* keepLive({
        ...LIVE_POLICY,
        url: addressOf(token),
        mine,
        since: Date.now(),
        hasStopped: hasShared,
        onPeople: (people) => tell(WatchingEvent.Meet({ people })),
        onState: (link) => tell(WatchingEvent.Connect({ link })),
        onRefused: () =>
          tell(WatchingEvent.Unshare({ why: Sharing.Refused() })),
      });
    }).pipe(Effect.provide(layerWebSocketConstructorGlobal));
  }).pipe(setIdleTTL(0)),
);

/** Nothing to keep up with. */
export const unwatchedAtom = make(null);
