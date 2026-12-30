import type { PlaceType, Point } from "./place";
import { Effect, Schema } from "effect";
import { PlacesAnswer } from "./place";

const readAnswer = Schema.decodeUnknownEffect(PlacesAnswer);

/** A search that fails is one that finds nothing: a place can be typed too. */
const ask = (query: Record<string, string>) =>
  Effect.tryPromise(async (signal) => {
    const search = new URLSearchParams(query);
    const response = await fetch(`/api/places?${search.toString()}`, {
      signal,
    });
    const answer: unknown = await response.json();
    return answer;
  }).pipe(
    Effect.flatMap(readAnswer),
    Effect.map(({ places }) => places),
    Effect.catchCause((cause) =>
      Effect.logDebug("No places were found", cause).pipe(
        Effect.as<readonly PlaceType[]>([]),
      ),
    ),
  );

/** The places whose name is like `text`. */
export const findPlaces = (text: string): Promise<readonly PlaceType[]> =>
  Effect.runPromise(ask({ q: text }));

/** The place at a position under its name, or null when it has none. */
export const nameOf = ({ lat, lng }: Point): Promise<PlaceType | null> =>
  Effect.runPromise(
    ask({ at: `${String(lat)},${String(lng)}` }).pipe(
      Effect.map(([place]) =>
        place ? { label: place.label, lat, lon: lng } : null,
      ),
    ),
  );
