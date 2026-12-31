import { useAtom } from "@effect/atom-react";
import { Effect, Option } from "effect";
import { isFailure, value } from "effect/reactivity/AsyncResult";
import { fn } from "effect/reactivity/Atom";
import { useEffect, useEffectEvent, useRef, useState } from "react";

/** Opens the map that it is set to, and holds it. */
const mapAtom = () =>
  fn((open: Effect.Effect<google.maps.Map, unknown>) => open);

/** A map that is made once, in the element that takes `hostRef`. */
export function useGoogleMap(
  open: (host: HTMLElement) => Promise<google.maps.Map>,
) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [ownAtom] = useState(mapAtom);
  const [opened, make] = useAtom(ownAtom);
  const openIn = useEffectEvent(open);
  useEffect(() => {
    const host = hostRef.current;
    if (host) make(Effect.tryPromise(() => openIn(host)));
  }, [make]);
  return {
    hostRef,
    map: Option.getOrNull(value(opened)),
    isMissing: isFailure(opened),
  };
}
