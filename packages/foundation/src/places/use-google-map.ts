import { useAtom } from "@effect/atom-react";
import { Effect, Option } from "effect";
import { isFailure, value } from "effect/reactivity/AsyncResult";
import { fn } from "effect/reactivity/Atom";
import { useEffect, useEffectEvent, useRef, useState } from "react";

/** Opens the map that it is set to, and holds it. */
const mapAtom = () =>
  fn((open: Effect.Effect<google.maps.Map, unknown>) => open);

/** The keys move the map, and nothing else of the page. */
const keepKey = (event: KeyboardEvent) => event.stopPropagation();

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
    if (!host) return undefined;
    host.addEventListener("keydown", keepKey);
    make(Effect.tryPromise(() => openIn(host)));
    return () => host.removeEventListener("keydown", keepKey);
  }, [make]);
  return {
    hostRef,
    map: Option.getOrNull(value(opened)),
    isMissing: isFailure(opened),
  };
}
