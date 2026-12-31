import { useEffect, useEffectEvent, useRef, useState } from "react";

/** A map that is made once, in the element that takes `hostRef`. */
export function useGoogleMap(
  open: (host: HTMLElement) => Promise<google.maps.Map>,
) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [isMissing, setIsMissing] = useState(false);
  const make = useEffectEvent(open);
  useEffect(() => {
    if (!hostRef.current) return;
    let isGone = false;
    make(hostRef.current).then(
      (opened) => {
        if (!isGone) setMap(opened);
      },
      () => {
        if (!isGone) setIsMissing(true);
      },
    );
    return () => {
      isGone = true;
    };
  }, []);
  return { hostRef, map, isMissing };
}
