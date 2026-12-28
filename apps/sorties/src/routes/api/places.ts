import type { PlaceType as Place } from "../../lib/sortie/place";
import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { Option, Schema } from "effect";
import { CoordinatesText, PlaceQuery } from "../../lib/inputs";
import {
  addressFromGoogle,
  addressFromMap,
  placeFromGoogle,
  placesFromGoogle,
  placesFromMap,
} from "../../lib/sortie/place";

const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const NOMINATIM_REVERSE = "https://nominatim.openstreetmap.org/reverse";
const GOOGLE_AUTOCOMPLETE =
  "https://places.googleapis.com/v1/places:autocomplete";
const GOOGLE_DETAILS = "https://places.googleapis.com/v1/places";

/** Google Places when a key exists, OpenStreetMap otherwise. */
async function googleAutocomplete(
  query: string,
  key: string,
): Promise<Place[]> {
  const response = await fetch(GOOGLE_AUTOCOMPLETE, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask":
        "suggestions.placePrediction.placeId,suggestions.placePrediction.text.text",
    },
    body: JSON.stringify({ input: query, languageCode: "en" }),
  });
  if (!response.ok) {
    return [];
  }
  return placesFromGoogle(await response.json());
}

async function googleDetails(
  placeId: string,
  key: string,
): Promise<Place | null> {
  const response = await fetch(
    `${GOOGLE_DETAILS}/${encodeURIComponent(placeId)}?fields=formattedAddress,location`,
    { headers: { "X-Goog-Api-Key": key } },
  );
  if (!response.ok) {
    return null;
  }
  return placeFromGoogle(placeId, await response.json());
}

async function nominatim(query: string): Promise<Place[]> {
  const url = new URL(NOMINATIM);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("q", query);
  url.searchParams.set("limit", "6");
  url.searchParams.set("addressdetails", "0");
  const response = await fetch(url, {
    headers: {
      "User-Agent": "Sorties/1.0 (https://sorties.shikanime.studio)",
      "Accept-Language": "en",
    },
  });
  if (!response.ok) {
    return [];
  }
  return placesFromMap(await response.json());
}

/** "Where am I?" — the browser knows the coordinates, this gives them a name. */
async function reverseNominatim(
  lat: number,
  lon: number,
): Promise<Place | null> {
  const url = new URL(NOMINATIM_REVERSE);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lon));
  url.searchParams.set("zoom", "16");
  const response = await fetch(url, {
    headers: {
      "User-Agent": "Sorties/1.0 (https://sorties.shikanime.studio)",
      "Accept-Language": "en",
    },
  });
  if (!response.ok) return null;
  const label = addressFromMap(await response.json());
  return label ? { label, lat, lon } : null;
}

async function reverseGoogle(
  lat: number,
  lon: number,
  key: string,
): Promise<Place | null> {
  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("latlng", `${String(lat)},${String(lon)}`);
  url.searchParams.set("key", key);
  const response = await fetch(url);
  if (!response.ok) return null;
  const label = addressFromGoogle(await response.json());
  return label ? { label, lat, lon } : null;
}

const readCoordinates = Schema.decodeUnknownOption(CoordinatesText);
const readQuery = Schema.decodeUnknownOption(PlaceQuery);

export const Route = createFileRoute("/api/places")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const url = new URL(request.url);
        const key = env.GOOGLE_MAPS_API_KEY;
        const reverse = url.searchParams.get("reverse");
        if (reverse) {
          const parsed = readCoordinates(reverse);
          if (Option.isNone(parsed)) {
            return Response.json({ place: null }, { status: 400 });
          }
          const [lat, lon] = parsed.value;
          const place = key
            ? await reverseGoogle(lat, lon, key)
            : await reverseNominatim(lat, lon);
          return Response.json({ place });
        }
        const placeId = url.searchParams.get("placeId");
        if (placeId) {
          if (!key) {
            return Response.json({ place: null }, { status: 404 });
          }
          return Response.json({ place: await googleDetails(placeId, key) });
        }
        const parsed = readQuery(url.searchParams.get("q"));
        if (Option.isNone(parsed)) {
          return Response.json({ places: [] });
        }
        const places = key
          ? await googleAutocomplete(parsed.value, key)
          : await nominatim(parsed.value);
        return Response.json(
          { places },
          { headers: { "cache-control": "public, max-age=60" } },
        );
      },
    },
  },
});
