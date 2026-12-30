import type { LivePerson } from "@shikanime-studio/sorties-sdk/live";
import type { Point } from "../../lib/place/place";
import { useEffect, useRef, useState } from "react";
import { useWords } from "../../i18n/messages";
import {
  fitEveryone,
  openLiveMap,
  showEveryone,
} from "../../lib/live/live-map";

/** Everyone who shares, and the place, on one map that follows them. */
export function LiveMap({
  now,
  people,
  place,
}: {
  now: number;
  people: readonly LivePerson[];
  place: Point | null;
}) {
  const t = useWords();
  const hostRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [isMissing, setIsMissing] = useState(false);

  useEffect(() => {
    if (!hostRef.current) return;
    let isGone = false;
    openLiveMap(hostRef.current).then(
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

  const lat = place?.lat;
  const lng = place?.lng;
  useEffect(() => {
    if (!map) return;
    const at = lat === undefined || lng === undefined ? null : { lat, lng };
    showEveryone(map, { people, place: at }, now);
  }, [map, now, people, lat, lng]);

  // It moves by itself for who comes or goes, not for each step: someone may
  // be looking at one corner of it.
  const latestRef = useRef({ people, place });
  useEffect(() => {
    latestRef.current = { people, place };
  });
  const who = people.map(({ name, whose }) => `${whose} ${name}`).sort();
  const crowd = who.join("\n");
  useEffect(() => {
    if (map) fitEveryone(map, latestRef.current);
  }, [map, crowd, lat, lng]);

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
