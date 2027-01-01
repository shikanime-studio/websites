import { Coordinates } from "@shikanime-studio/std";
import { Option, Schema } from "effect";
import { readEach } from "../read-each";

/** The most letters of a name. */
const LONGEST = 200;

/** Somewhere with a name. One that was only typed has no position. */
export const Place = Schema.Struct({
  label: Schema.String,
  lat: Schema.NullOr(Coordinates.Latitude),
  lon: Schema.NullOr(Coordinates.Longitude),
});
export type PlaceType = typeof Place.Type;

/** A position, as Google has it. */
export interface Point {
  readonly lat: number;
  readonly lng: number;
}

/** What `/api/places` answers, about a few letters and about a position. */
export const PlacesAnswer = Schema.Struct({ places: Schema.Array(Place) });

/** Photon says what it finds in OpenStreetMap as GeoJSON. */
const Found = Schema.Struct({
  geometry: Schema.Struct({
    coordinates: Schema.Tuple([Coordinates.Longitude, Coordinates.Latitude]),
  }),
  properties: Schema.Struct({
    name: Schema.optional(Schema.String),
    housenumber: Schema.optional(Schema.String),
    street: Schema.optional(Schema.String),
    city: Schema.optional(Schema.String),
    country: Schema.optional(Schema.String),
  }),
});
const FoundList = Schema.Struct({ features: Schema.Unknown });
const readFound = readEach(Found);

/** "Parc de Bercy, Quai de Bercy, Paris, France", each part once. */
function labelOf({
  name,
  housenumber,
  street,
  city,
  country,
}: (typeof Found.Type)["properties"]): string {
  const address = street && [housenumber, street].filter(Boolean).join(" ");
  const parts = [name, address, city, country].flatMap((part) => {
    const text = part?.trim();
    return text ? [text] : [];
  });
  return [...new Set(parts)].join(", ").slice(0, LONGEST);
}

/** The places in an answer of Photon. One without a name is of no use. */
export const placesFromPhoton = (answer: unknown): PlaceType[] =>
  Option.match(Schema.decodeUnknownOption(FoundList)(answer), {
    onNone: () => [],
    onSome: ({ features }) =>
      readFound(features).flatMap(({ geometry, properties }) => {
        const [lon, lat] = geometry.coordinates;
        const label = labelOf(properties);
        return label ? [{ label, lat, lon }] : [];
      }),
  });

/** A place as someone wrote it, or nothing when they wrote nothing. */
export function typedPlace(text: string): PlaceType | null {
  const label = text.trim().slice(0, LONGEST);
  return label ? { label, lat: null, lon: null } : null;
}

/** A position, until its name is known. */
export const placeAt = ({ lat, lng }: Point): PlaceType => ({
  label: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
  lat,
  lon: lng,
});

/** Where the pin of a place goes. */
export const pointOf = (place: PlaceType | null): Point | null =>
  place && place.lat !== null && place.lon !== null
    ? { lat: place.lat, lng: place.lon }
    : null;
