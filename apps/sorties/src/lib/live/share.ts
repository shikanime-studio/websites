import type { LivePosition } from "@shikanime-studio/sorties-sdk/live";

/**
 * How long a position is shown after it was last sent. A phone that loses its
 * network or runs out of battery never says that it stopped, so this is what
 * takes the position away for certain.
 */
export const LIVE_MS = 5 * 60 * 1000;

/** How often a position is sent again while nobody moves, so that it stays. */
export const RESEND_MS = 60 * 1000;

/** The least time between two positions of someone who moves. */
export const SEND_MS = 2000;

/** After this long, people are shown as last seen, and not as there now. */
export const RECENT_MS = 2 * RESEND_MS;

export interface FollowOptions {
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
    { enableHighAccuracy: true, maximumAge: 5000 },
  );
  function end() {
    if (isOver) return;
    isOver = true;
    geolocation.clearWatch(watch);
  }
  return end;
}
