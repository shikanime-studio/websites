import type { Point } from "./place";
import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
import { GOOGLE_MAPS_KEY } from "../config";

/** Paris, where the studio is, until there is a place. */
const START = { center: { lat: 48.8566, lng: 2.3522 }, zoom: 11 };
/** Close enough to tell one entrance from another. */
export const CLOSE = 15;

export const PIN = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="26" height="36" viewBox="0 0 26 36"><path d="M13 0C5.8 0 0 5.8 0 13c0 9.4 13 23 13 23s13-13.6 13-23C26 5.8 20.2 0 13 0Z" fill="#ff4d00"/><circle cx="13" cy="12.5" r="5" fill="#fff"/></svg>',
)}`;

/** The theme of the page. Google asks for it once, as the map is made. */
const themeOf = ({ dataset }: HTMLElement): string =>
  // eslint-disable-next-line dot-notation -- index signature access required by TS4111
  dataset["theme"]?.toUpperCase() ?? "FOLLOW_SYSTEM";

let isSetUp = false;

/** A Google map in `host`. Each one that is made is billed. */
export async function newMap(host: HTMLElement): Promise<google.maps.Map> {
  const page = document.documentElement;
  if (!isSetUp) {
    setOptions({ key: GOOGLE_MAPS_KEY, language: page.lang });
    isSetUp = true;
  }
  const { Map: GoogleMap } = await importLibrary("maps");
  return new GoogleMap(host, {
    ...START,
    colorScheme: themeOf(page),
    disableDefaultUI: true,
    zoomControl: true,
    // A tap on a shop puts the pin there, and does not open its card.
    clickableIcons: false,
  });
}

/** A map with one pin, which tells where it was tapped. */
export async function openMap(
  host: HTMLElement,
  onTap: (point: Point) => void,
): Promise<google.maps.Map> {
  const map = await newMap(host);
  map.data.setStyle({ clickable: false, icon: PIN });
  map.addListener("click", ({ latLng }: google.maps.MapMouseEvent) => {
    if (latLng) onTap(latLng.toJSON());
  });
  return map;
}

/** Puts the one pin at `point` and shows it, or takes it away. */
export function showPin(map: google.maps.Map, point: Point | null): void {
  map.data.forEach((pin) => {
    map.data.remove(pin);
  });
  if (!point) return;
  map.data.add({ geometry: point });
  map.panTo(point);
  if ((map.getZoom() ?? 0) < CLOSE) map.setZoom(CLOSE);
}
