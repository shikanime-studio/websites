import type { Point } from "@shikanime-studio/foundation/places/place";
import type { LivePerson } from "@shikanime-studio/sorties-sdk/live";
import type { LivePolicy } from "../policy";
import { newMap, PIN } from "@shikanime-studio/foundation/places/google-map";
import { Duration } from "effect";
import { MAP_OPTIONS } from "../config";

export interface OnMap {
  readonly people: readonly LivePerson[];
  readonly place: Point | null;
}

const PLACE = "place";
const [INK, SIGNAL, PAPER] = ["#111111", "#ff4d00", "#ffffff"];

/** One letter, which can be more than one code unit. */
export const initialOf = (name: string): string =>
  ([...name.trim()][0] ?? "?").toUpperCase();

/** A dot with the first letter of a name, orange for one's own. */
function dotOf(feature: google.maps.Data.Feature) {
  const isMine = feature.getProperty("whose") === "mine";
  return {
    clickable: false,
    icon: {
      path: google.maps.SymbolPath.CIRCLE,
      scale: 13,
      fillColor: isMine ? SIGNAL : INK,
      fillOpacity: 1,
      strokeColor: PAPER,
      strokeWeight: 2,
    },
    label: {
      text: String(feature.getProperty("initial")),
      color: PAPER,
      fontSize: "12px",
      fontWeight: "600",
    },
    opacity: feature.getProperty("isRecent") === true ? 1 : 0.5,
    zIndex: isMine ? 2 : 1,
  };
}

/** The corners that have all of these in them. Null for none. */
export function boundsOf(
  points: readonly Point[],
): google.maps.LatLngBoundsLiteral | null {
  if (points.length === 0) return null;
  const lats = points.map(({ lat }) => lat);
  const lngs = points.map(({ lng }) => lng);
  return {
    north: Math.max(...lats),
    south: Math.min(...lats),
    east: Math.max(...lngs),
    west: Math.min(...lngs),
  };
}

/** A map of everyone who shares, and of the place they go to. */
export async function openLiveMap(host: HTMLElement): Promise<google.maps.Map> {
  const map = await newMap(host, MAP_OPTIONS);
  // Two people at one table don't need every tile of the room.
  map.setOptions({ maxZoom: 18 });
  map.data.setStyle((feature) =>
    feature.getId() === PLACE
      ? { clickable: false, icon: PIN }
      : dotOf(feature),
  );
  return map;
}

function put(
  { data }: google.maps.Map,
  id: string,
  point: Point,
  properties: Record<string, unknown>,
): void {
  const known = data.getFeatureById(id);
  if (!known) {
    data.add({ id, geometry: point, properties });
    return;
  }
  known.setGeometry(point);
  for (const [name, value] of Object.entries(properties)) {
    known.setProperty(name, value);
  }
}

/** Moves everyone to where they are now, and leaves out who is gone. */
export function showEveryone(
  map: google.maps.Map,
  { people, place }: OnMap,
  { now, recentFor }: { now: number } & Pick<LivePolicy, "recentFor">,
): void {
  const shown = new Set(people.map(({ seat }) => seat));
  if (place) {
    shown.add(PLACE);
    put(map, PLACE, place, {});
  }
  for (const { seat, name, whose, position, seenAt } of people) {
    const { lat, lng } = position;
    put(
      map,
      seat,
      { lat, lng },
      {
        whose,
        initial: initialOf(name),
        isRecent: now - seenAt < Duration.toMillis(recentFor),
      },
    );
  }
  map.data.forEach((feature) => {
    if (!shown.has(String(feature.getId()))) map.data.remove(feature);
  });
}

/** Moves the map so that everyone is on it. */
export function fitEveryone(
  map: google.maps.Map,
  { people, place }: OnMap,
): void {
  const points = [
    ...people.map(({ position }) => position),
    ...(place ? [place] : []),
  ];
  const [first, ...others] = points;
  const bounds = boundsOf(points);
  if (!first || !bounds) return;
  if (others.length > 0) {
    map.fitBounds(bounds, 40);
    return;
  }
  map.setCenter({ lat: first.lat, lng: first.lng });
  map.setZoom(MAP_OPTIONS.closeZoom);
}
