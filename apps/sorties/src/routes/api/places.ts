import type { PlaceType } from "../../lib/place/place";
import { createFileRoute } from "@tanstack/react-router";
import { Array, Effect, Option, Schema } from "effect";
import { CoordinatesText, PlaceQuery } from "../../lib/inputs";
import { placesFromPhoton } from "../../lib/place/place";
import { telemetry } from "../../lib/telemetry";

/**
 * Finds places in OpenStreetMap while someone types, which Nominatim does not
 * allow. Names from Google may not stand beside a map in Europe, and may not
 * be kept: see "Places" in the documentation.
 */
const PHOTON = "https://photon.komoot.io";

const askPhoton = (path: string, query: Record<string, string>) =>
  Effect.tryPromise(async (signal) => {
    const url = new URL(path, PHOTON);
    url.search = new URLSearchParams(query).toString();
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Sorties/1.0 (https://sorties.shikanime.studio)",
      },
      signal,
    });
    const answer: unknown = response.ok ? await response.json() : null;
    return placesFromPhoton(answer);
  }).pipe(
    Effect.timeout("5 seconds"),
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
function placesFor(asked: URLSearchParams) {
  const at = readCoordinates(asked.get("at"));
  if (Option.isSome(at)) {
    const [lat, lon] = at.value;
    return askPhoton("/reverse", { lat: String(lat), lon: String(lon) });
  }
  const text = readQuery(asked.get("q"));
  return Option.isSome(text)
    ? askPhoton("/api", { q: text.value, limit: "6" })
    : Effect.succeed<PlaceType[]>([]);
}

export const Route = createFileRoute("/api/places")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const { searchParams } = new URL(request.url);
        const places = await Effect.runPromise(
          Effect.provide(placesFor(searchParams), telemetry),
        );
        // Nothing may only mean that Photon was away.
        const kept = places.length > 0 ? "public, max-age=86400" : "no-store";
        return Response.json(
          { places },
          { headers: { "cache-control": kept } },
        );
      },
    },
  },
});
