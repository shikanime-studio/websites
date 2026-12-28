import { readEach } from "@shikanime-studio/app/read-each";
import { Option, Schema } from "effect";
import { Latitude, Longitude } from "../inputs";

/** A place someone can pick. One found by its name alone has no position yet. */
export const Place = Schema.Struct({
  label: Schema.String,
  lat: Schema.NullOr(Latitude),
  lon: Schema.NullOr(Longitude),
  placeId: Schema.optionalKey(Schema.String),
});
export type PlaceType = typeof Place.Type;

/** What `/api/places` answers about one place, and about a search. */
export const PlaceAnswer = Schema.Struct({ place: Schema.NullOr(Place) });
export const PlacesAnswer = Schema.Struct({ places: Schema.Array(Place) });

const GoogleSuggestion = Schema.Struct({
  placePrediction: Schema.Struct({
    placeId: Schema.optionalKey(Schema.String),
    text: Schema.Struct({ text: Schema.NonEmptyString }),
  }),
});
const GoogleSuggestions = Schema.Struct({ suggestions: Schema.Unknown });
const readSuggestions = readEach(GoogleSuggestion);
const GoogleDetails = Schema.Struct({
  formattedAddress: Schema.NonEmptyString,
  location: Schema.optionalKey(
    Schema.Struct({ latitude: Latitude, longitude: Longitude }),
  ),
});
const GoogleAddresses = Schema.Struct({
  results: Schema.Array(
    Schema.Struct({ formatted_address: Schema.NonEmptyString }),
  ),
});

const MapAddress = Schema.Struct({ display_name: Schema.NonEmptyString });
const MapRow = Schema.Struct({
  ...MapAddress.fields,
  lat: Schema.FiniteFromString.pipe(Schema.decodeTo(Latitude)),
  lon: Schema.FiniteFromString.pipe(Schema.decodeTo(Longitude)),
  place_id: Schema.optionalKey(Schema.Finite),
});

const readRows = readEach(MapRow);

const idOf = (placeId: number | string | undefined) =>
  placeId ? { placeId: String(placeId) } : {};

/** What Google suggests for a few letters: names, without positions. */
export const placesFromGoogle = (answer: unknown): PlaceType[] =>
  Option.match(Schema.decodeUnknownOption(GoogleSuggestions)(answer), {
    onNone: () => [],
    onSome: ({ suggestions }) =>
      readSuggestions(suggestions).map(({ placePrediction }) => ({
        label: placePrediction.text.text,
        lat: null,
        lon: null,
        ...idOf(placePrediction.placeId),
      })),
  });

/** What Google knows about the place `placeId`. */
export const placeFromGoogle = (
  placeId: string,
  answer: unknown,
): PlaceType | null =>
  Option.match(Schema.decodeUnknownOption(GoogleDetails)(answer), {
    onNone: () => null,
    onSome: ({ formattedAddress, location }) => ({
      label: formattedAddress,
      lat: location?.latitude ?? null,
      lon: location?.longitude ?? null,
      placeId,
    }),
  });

/** What Google calls a position. */
export const addressFromGoogle = (answer: unknown): string | null =>
  Option.match(Schema.decodeUnknownOption(GoogleAddresses)(answer), {
    onNone: () => null,
    onSome: ({ results }) => results[0]?.formatted_address ?? null,
  });

/** What OpenStreetMap finds. */
export const placesFromMap = (answer: unknown): PlaceType[] =>
  readRows(answer).map((row) => ({
    label: row.display_name,
    lat: row.lat,
    lon: row.lon,
    ...idOf(row.place_id),
  }));

/** What OpenStreetMap calls a position. */
export const addressFromMap = (answer: unknown): string | null =>
  Option.match(Schema.decodeUnknownOption(MapAddress)(answer), {
    onNone: () => null,
    onSome: ({ display_name }) => display_name,
  });
