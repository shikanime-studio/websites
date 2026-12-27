import { Schema } from "effect";
import { Latitude, Longitude } from "../inputs";

/** Where the others are, as the server tells it. */
export const SharedLocations = Schema.Struct({
  locations: Schema.Array(
    Schema.Struct({
      name: Schema.String,
      lat: Latitude,
      lng: Longitude,
      updatedAt: Schema.DateFromString,
    }),
  ),
});
export type SharedLocation = (typeof SharedLocations.Type)["locations"][number];

/**
 * How long a position is shown after it was last sent. A browser that closes,
 * loses its network or runs out of battery may never say that it stopped, so
 * this is what takes the position away for certain.
 */
export const LIVE_MS = 5 * 60 * 1000;

/** How often a position is sent again while nobody moves, so that it stays. */
export const RESEND_MS = 60 * 1000;

/** What was sent at this time or before is no longer shown. */
export const liveSince = (now: Date): Date => new Date(now.getTime() - LIVE_MS);

export interface Position {
  readonly lat: number;
  readonly lng: number;
  readonly accuracy: number;
}

export interface LiveOptions {
  readonly geolocation: Pick<Geolocation, "clearWatch" | "watchPosition">;
  readonly send: (position: Position) => Promise<void>;
  /** Takes the position away. It may be called as the page closes. */
  readonly clear: () => Promise<void>;
  /** "denied" also means that sharing has ended. */
  readonly onError: (reason: "denied" | "failed") => void;
}

/**
 * Sends where someone is until the returned function is called, or until the
 * browser stops telling. Either way their position is then taken away.
 */
export function shareLive({
  geolocation,
  send,
  clear,
  onError,
}: LiveOptions): () => void {
  const sending = new Set<Promise<void>>();
  let last: Position | null = null;
  let ended = false;

  const push = () => {
    if (ended || !last) return;
    const sent: Promise<void> = send(last)
      .catch(() => {
        if (!ended) onError("failed");
      })
      .finally(() => sending.delete(sent));
    sending.add(sent);
  };

  const resend = setInterval(push, RESEND_MS);
  const watch = geolocation.watchPosition(
    ({ coords }) => {
      last = {
        lat: coords.latitude,
        lng: coords.longitude,
        accuracy: coords.accuracy,
      };
      push();
    },
    () => {
      if (ended) return;
      end();
      onError("denied");
    },
    { enableHighAccuracy: true, maximumAge: 15_000 },
  );

  function end() {
    if (ended) return;
    ended = true;
    clearInterval(resend);
    geolocation.clearWatch(watch);
    // Not awaited first: the page may be closing.
    void clear().catch(() => {});
    // A position still on its way could arrive after that, and stay.
    if (sending.size > 0) {
      void Promise.all(sending)
        .then(clear)
        .catch(() => {});
    }
  }

  return end;
}
