import type { Point } from "./place";

/** What an app needs for its maps. */
export interface MapOptions {
  /** Its own key, which Google takes from its address only. */
  readonly key: string;
  /** How close a map goes to its pin, at least. */
  readonly closeZoom: number;
}

/** Paris, where the studio is, until there is a place. */
const START = { center: { lat: 48.8566, lng: 2.3522 }, zoom: 11 };

/** A pin in the orange of the studio. */
export const PIN = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="26" height="36" viewBox="0 0 26 36"><path d="M13 0C5.8 0 0 5.8 0 13c0 9.4 13 23 13 23s13-13.6 13-23C26 5.8 20.2 0 13 0Z" fill="#ff4d00"/><circle cx="13" cy="12.5" r="5" fill="#fff"/></svg>',
)}`;

/** The theme of the page. Google asks for it once, as the map is made. */
const themeOf = ({ dataset }: HTMLElement): string =>
  // eslint-disable-next-line dot-notation -- index signature access required by TS4111
  dataset["theme"]?.toUpperCase() ?? "FOLLOW_SYSTEM";

/** What Google calls once it is there. */
const Ready = "onGoogleMaps";

let loading: Promise<void> | undefined;

/** Brings Google Maps into the page, once, in the language of the page. */
function loadMaps(key: string, language: string): Promise<void> {
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    const asked = { key, language, loading: "async" };
    const query = new URLSearchParams({ ...asked, callback: Ready });
    Object.assign(globalThis, { [Ready]: resolve });
    script.src = `https://maps.googleapis.com/maps/api/js?${query.toString()}`;
    script.addEventListener("error", () => {
      // The next map that is opened tries again.
      loading = undefined;
      script.remove();
      reject(new Error("Google Maps could not be loaded"));
    });
    document.head.appendChild(script);
  });
  return loading;
}

/** A Google map in `host`. Each one that is made is billed. */
export async function newMap(
  host: HTMLElement,
  { key }: Pick<MapOptions, "key">,
): Promise<google.maps.Map> {
  const page = document.documentElement;
  await loadMaps(key, page.lang);
  const { Map: GoogleMap } = await google.maps.importLibrary("maps");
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
  options: MapOptions,
  onTap: (point: Point) => void,
): Promise<google.maps.Map> {
  const map = await newMap(host, options);
  map.data.setStyle({ clickable: false, icon: PIN });
  map.addListener("click", ({ latLng }: google.maps.MapMouseEvent) => {
    if (latLng) onTap(latLng.toJSON());
  });
  return map;
}

/** Puts the one pin at `point` and shows it, or takes it away. */
export function showPin(
  map: google.maps.Map,
  point: Point | null,
  { closeZoom }: Pick<MapOptions, "closeZoom">,
): void {
  map.data.forEach((pin) => {
    map.data.remove(pin);
  });
  if (!point) return;
  map.data.add({ geometry: point });
  map.panTo(point);
  if ((map.getZoom() ?? 0) < closeZoom) map.setZoom(closeZoom);
}
