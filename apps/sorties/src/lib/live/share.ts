import type { LivePosition } from "@shikanime-studio/sorties-sdk/live";
import type { LivePolicy } from "../policy";
import { Duration } from "effect";

export interface FollowOptions extends Pick<LivePolicy, "positionAge"> {
  readonly geolocation: Pick<Geolocation, "clearWatch" | "watchPosition">;
  readonly onPosition: (position: LivePosition) => void;
  /** The browser won't tell, and is not asked any more. */
  readonly onDenied: () => void;
}

/**
 * Follows where this device is, until the returned function is called or the
 * browser is not allowed to tell. Not finding it for a moment ends nothing:
 * someone may be in a tunnel.
 */
export function followPosition({
  geolocation,
  onPosition,
  onDenied,
  positionAge,
}: FollowOptions): () => void {
  let isOver = false;
  const watch = geolocation.watchPosition(
    ({ coords }) => {
      if (isOver) return;
      onPosition({
        lat: coords.latitude,
        lng: coords.longitude,
        accuracy: Math.min(coords.accuracy, 100_000),
      });
    },
    ({ code, PERMISSION_DENIED }) => {
      if (isOver || code !== PERMISSION_DENIED) return;
      end();
      onDenied();
    },
    { enableHighAccuracy: true, maximumAge: Duration.toMillis(positionAge) },
  );
  function end() {
    if (isOver) return;
    isOver = true;
    geolocation.clearWatch(watch);
  }
  return end;
}
