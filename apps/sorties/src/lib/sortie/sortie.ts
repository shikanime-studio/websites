import { Status } from "@shikanime-studio/sorties-sdk/contract";
import { Schema } from "effect";

export type SortieStatus = typeof Status.Type;

/** What a sortie can be, in the order it comes. */
export const SORTIE_STATUSES = Status.literals;

export const isSortieStatus = Schema.is(Status);

export interface PlaceShown {
  locationName: string | null;
  locationAddress: string | null;
  locationLat: number | null;
  locationLng: number | null;
}

/** What to look for on a map: the pin, or else its words. Empty for nowhere. */
export function whereabouts(place: PlaceShown): string {
  const { locationLat: lat, locationLng: lng } = place;
  return lat !== null && lng !== null
    ? `${String(lat)},${String(lng)}`
    : place.locationAddress || place.locationName || "";
}

export function mapLinkUrl(locationAddress: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(locationAddress)}`;
}
