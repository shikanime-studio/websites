import type { MapOptions } from "../../places/google-map";
import type { Point } from "../../places/place";
import { useEffect, useRef } from "react";
import { openMap, showPin } from "../../places/google-map";
import { useGoogleMap } from "../../places/use-google-map";

interface PlaceMapProps {
  /** What the map is called, for who can't see it. */
  label: string;
  /** What stands there when Google can't be reached. */
  missing: string;
  options: MapOptions;
  point: Point | null;
  onPick: (point: Point) => void;
  /** How high it is. */
  className?: string;
}

/** A Google map with one pin. A tap puts it somewhere else. */
export function PlaceMap({
  label,
  missing,
  options,
  point,
  onPick,
  className = "h-72",
}: PlaceMapProps) {
  // The map is made once, and calls what is current.
  const pickRef = useRef(onPick);
  useEffect(() => {
    pickRef.current = onPick;
  });
  const { hostRef, map, isMissing } = useGoogleMap((host) =>
    openMap(host, options, (tapped) => {
      pickRef.current(tapped);
    }),
  );

  const lat = point?.lat;
  const lng = point?.lng;
  const { closeZoom } = options;
  useEffect(() => {
    if (!map) return;
    const at = lat === undefined || lng === undefined ? null : { lat, lng };
    showPin(map, at, { closeZoom });
  }, [map, lat, lng, closeZoom]);

  if (isMissing) return <p className="text-secondary text-sm">{missing}</p>;
  return (
    <div
      aria-label={label}
      className={`bg-surface w-full ${className}`}
      ref={hostRef}
      role="region"
    />
  );
}
