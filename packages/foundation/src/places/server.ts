import type { Layer } from "effect";
import type { PlaceType } from "./place";
import { Array, Duration, Effect, Option, Schema } from "effect";
import { CoordinatesText, PlaceQuery } from "./asked";
import { placesFromPhoton } from "./place";

/** What an app decides for its search of places. */
export interface PlacesPolicy {
  /** How long Photon has to answer. */
  readonly patience: Duration.Duration;
  /** How many places are offered. */
  readonly mostOffered: number;
  /** How long browsers keep an answer. */
  readonly keptFor: Duration.Duration;
}

interface Asking {
  /** Who asks, as Photon wants to know. */
  readonly agent: string;
  readonly policy: PlacesPolicy;
}

/**
 * Finds places in OpenStreetMap while someone types, which Nominatim does not
 * allow. Names from Google may not stand beside a map in Europe, and may not
 * be kept: see "Places" in the documentation of Sorties.
 */
const PHOTON = "https://photon.komoot.io";

const askPhoton = (
  path: string,
  query: Record<string, string>,
  { agent, policy: { patience } }: Asking,
) =>
  Effect.tryPromise(async (signal) => {
    const url = new URL(path, PHOTON);
    url.search = new URLSearchParams(query).toString();
    const response = await fetch(url, {
      headers: {
        "User-Agent": agent,
      },
      signal,
    });
    const answer: unknown = response.ok ? await response.json() : null;
    return placesFromPhoton(answer);
  }).pipe(
    Effect.timeout(patience),
    // The place can still be typed, or put on the map.
    Effect.catchCause((cause) =>
      Effect.as(
        Effect.logWarning("Photon gave no places:", cause),
        Array.empty<PlaceType>(),
      ),
    ),
  );

const readCoordinates = Schema.decodeUnknownOption(CoordinatesText);
const readQuery = Schema.decodeUnknownOption(PlaceQuery);

/** What was asked of Photon: what is at a position, or what has a name. */
function placesFor(asked: URLSearchParams, asking: Asking) {
  const at = readCoordinates(asked.get("at"));
  if (Option.isSome(at)) {
    const [lat, lon] = at.value;
    return askPhoton(
      "/reverse",
      { lat: String(lat), lon: String(lon) },
      asking,
    );
  }
  const text = readQuery(asked.get("q"));
  return Option.isSome(text)
    ? askPhoton(
        "/api",
        { q: text.value, limit: String(asking.policy.mostOffered) },
        asking,
      )
    : Effect.succeed<PlaceType[]>([]);
}

export interface PlacesOptions {
  /** The app and its address, such as `Fade/1.0 (https://…)`. */
  readonly agent: string;
  /** What the app was told. */
  readonly policy: Effect.Effect<PlacesPolicy>;
  readonly telemetry: Layer.Layer<never>;
}

/** What `/api/places` of an app does, which `ask-places` asks. */
export const placesHandlers = ({
  agent,
  policy: told,
  telemetry,
}: PlacesOptions) => ({
  GET: async ({ request }: { request: Request }) => {
    const { searchParams } = new URL(request.url);
    const { places, keptFor } = await Effect.runPromise(
      Effect.gen(function* () {
        const policy = yield* told;
        const places = yield* placesFor(searchParams, { agent, policy });
        return { places, keptFor: policy.keptFor };
      }).pipe(Effect.provide(telemetry)),
    );
    // Nothing may only mean that Photon was away.
    const kept =
      places.length > 0
        ? `public, max-age=${String(Duration.toSeconds(keptFor))}`
        : "no-store";
    return Response.json({ places }, { headers: { "cache-control": kept } });
  },
});
