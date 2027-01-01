import type { Point } from "@shikanime-studio/foundation/places/place";
import type { LivePerson } from "@shikanime-studio/sorties-sdk/live";
import { useGoogleMap } from "@shikanime-studio/foundation/places/use-google-map";
import { useEffect, useRef } from "react";
import { useWords } from "../../i18n/messages";
import { LIVE_POLICY } from "../../lib/config";
import {
  fitEveryone,
  openLiveMap,
  showEveryone,
} from "../../lib/live/live-map";

interface LiveMapProps {
  now: number;
  people: readonly LivePerson[];
  place: Point | null;
}

/** Keeps the map as things are, and moves it for who comes or goes. */
function useFollowed(
  map: google.maps.Map | null,
  { now, people, place }: LiveMapProps,
) {
  const lat = place?.lat;
  const lng = place?.lng;
  useEffect(() => {
    if (!map) return;
    const at = lat === undefined || lng === undefined ? null : { lat, lng };
    showEveryone(map, { people, place: at }, { now, ...LIVE_POLICY });
  }, [map, now, people, lat, lng]);

  // Not for each step: someone may be looking at one corner of it.
  const latestRef = useRef({ people, place });
  useEffect(() => {
    latestRef.current = { people, place };
  });
  const who = people.map(({ name, whose }) => `${whose} ${name}`).sort();
  const crowd = who.join("\n");
  useEffect(() => {
    if (map) fitEveryone(map, latestRef.current);
  }, [map, crowd, lat, lng]);
}

/** Everyone who shares, and the place, on one map that follows them. */
export function LiveMap(props: LiveMapProps) {
  const t = useWords();
  const { hostRef, map, isMissing } = useGoogleMap(openLiveMap);
  useFollowed(map, props);
  if (isMissing) {
    return <p className="text-secondary text-sm">{t("place.noMap")}</p>;
  }
  return (
    <div
      aria-label={t("live.mapLabel")}
      className="border-border bg-surface h-72 w-full overflow-hidden border"
      ref={hostRef}
      role="region"
    />
  );
}
