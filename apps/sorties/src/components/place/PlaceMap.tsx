import type { Point } from "../../lib/place/place";
import { useEffect, useRef, useState } from "react";
import { useWords } from "../../i18n/messages";
import { openMap, showPin } from "../../lib/place/google-map";

/** A Google map with one pin. A tap puts it somewhere else. */
export function PlaceMap({
  point,
  onPick,
}: {
  point: Point | null;
  onPick: (point: Point) => void;
}) {
  const t = useWords();
  const hostRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [isMissing, setIsMissing] = useState(false);
  // The map is made once, and calls what is current.
  const pickRef = useRef(onPick);
  useEffect(() => {
    pickRef.current = onPick;
  });

  useEffect(() => {
    if (!hostRef.current) return;
    let isGone = false;
    openMap(hostRef.current, (tapped) => {
      pickRef.current(tapped);
    }).then(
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

  const lat = point?.lat;
  const lng = point?.lng;
  useEffect(() => {
    if (!map) return;
    showPin(map, lat === undefined || lng === undefined ? null : { lat, lng });
  }, [map, lat, lng]);

  if (isMissing) {
    return <p className="text-secondary text-sm">{t("place.noMap")}</p>;
  }
  return (
    <div className="border-border overflow-hidden border">
      <div
        aria-label={t("place.map")}
        className="bg-surface h-72 w-full"
        ref={hostRef}
        role="region"
      />
      <p className="text-secondary px-3 py-2 text-xs">{t("place.tapMap")}</p>
    </div>
  );
}
