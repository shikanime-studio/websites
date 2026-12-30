import type { SortieKind, SortieStatus } from "../../schema";
import { Schema } from "effect";

export type { SortieKind, SortieStatus };

export const SORTIE_KINDS = ["shoot", "outing"] as const;

export const SORTIE_STATUSES = [
  "requested",
  "accepted",
  "scheduled",
  "completed",
  "delivered",
] as const;

export const isSortieKind = Schema.is(Schema.Literals(SORTIE_KINDS));
export const isSortieStatus = Schema.is(Schema.Literals(SORTIE_STATUSES));

const NEXT: Readonly<Record<SortieStatus, readonly SortieStatus[]>> = {
  requested: ["accepted"],
  accepted: ["scheduled", "completed"],
  scheduled: ["completed"],
  completed: ["delivered"],
  delivered: [],
};

/** Nothing follows. An outing is over once it took place. */
export function isFinal(kind: SortieKind, status: SortieStatus): boolean {
  return (
    NEXT[status].length === 0 || (kind === "outing" && status === "completed")
  );
}

/** What a sortie can become. Without a date it is not one with a date set. */
export function nextStatuses(
  kind: SortieKind,
  from: SortieStatus,
  isDated: boolean,
): readonly SortieStatus[] {
  return isFinal(kind, from)
    ? []
    : NEXT[from].filter((to) => to !== "scheduled" || isDated);
}

export function canTransition(
  kind: SortieKind,
  from: SortieStatus,
  to: SortieStatus,
  isDated: boolean,
): boolean {
  return nextStatuses(kind, from, isDated).includes(to);
}

/** The words of an outing are not those of a shoot. */
export function statusKey(kind: SortieKind, status: SortieStatus) {
  switch (status) {
    case "accepted":
    case "scheduled":
    case "completed":
      return kind === "outing"
        ? (`status.outing.${status}` as const)
        : (`status.${status}` as const);
    default:
      return `status.${status}` as const;
  }
}

/** A map of a place, which needs no key and no script. */
export function mapEmbedUrl(locationAddress: string): string {
  return `https://www.google.com/maps?q=${encodeURIComponent(locationAddress)}&output=embed`;
}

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

const IMAGE_TYPES: ReadonlySet<string> = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

export const MAX_PHOTO_BYTES = 25 * 1024 * 1024;

/** Why a photo is not taken in; `null` for one that is. */
export function photoFault(file: {
  type: string;
  size: number;
}): string | null {
  if (!IMAGE_TYPES.has(file.type)) return "Unsupported image type";
  if (file.size > MAX_PHOTO_BYTES) return "Photo exceeds 25 MiB";
  return null;
}

export function photoObjectKey(
  sortieId: string,
  photoId: string,
  contentType: string,
): string {
  const extension = contentType.split("/")[1] ?? "bin";
  return `sorties/${sortieId}/${photoId}.${extension}`;
}
