import { TextInput } from "@astryxdesign/core/TextInput";
import { useEffect, useRef, useState } from "react";

export interface PlaceValue {
  name: string;
  query: string;
  lat: number | null;
  lng: number | null;
}

interface Suggestion {
  label: string;
  lat: number | null;
  lon: number | null;
  placeId?: string;
}

/**
 * One field, one list. The field asks the app's own `/api/places` proxy, which
 * prefers Google Places and falls back to OpenStreetMap, so the app works with
 * or without a Maps key.
 *
 * Typing is the only interaction: no modal, no "search" button, no separate
 * pin step. Choosing a suggestion is what makes the map appear.
 */
export function PlaceField({
  value,
  onChange,
}: {
  value: PlaceValue;
  onChange: (next: PlaceValue) => void;
}) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipNextSearchRef = useRef(false);

  useEffect(() => {
    return () => {
      if (searchTimerRef.current) {
        clearTimeout(searchTimerRef.current);
      }
    };
  }, []);

  function search(text: string): void {
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    if (text.trim().length < 3) {
      setSuggestions([]);
      return;
    }
    searchTimerRef.current = setTimeout(() => {
      setIsSearching(true);
      fetch(`/api/places?q=${encodeURIComponent(text.trim())}`)
        .then(async (response) =>
          response.ok
            ? ((await response.json()) as { places?: Suggestion[] })
            : { places: [] },
        )
        .then((body) => {
          setSuggestions(body.places ?? []);
          setIsOpen(true);
        })
        .catch(() => {
          setSuggestions([]);
        })
        .finally(() => {
          setIsSearching(false);
        });
    }, 260);
  }

  function choose(suggestion: Suggestion): void {
    skipNextSearchRef.current = true;
    setIsOpen(false);
    onChange({
      name: suggestion.label,
      query: suggestion.label,
      lat: suggestion.lat,
      lng: suggestion.lon,
    });
  }

  function locate(): void {
    if (!("geolocation" in navigator)) {
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        fetch(`/api/places?reverse=${latitude},${longitude}`)
          .then(async (response) =>
            response.ok ? ((await response.json()) as { place?: Suggestion }) : {},
          )
          .then((body) => {
            const label = body.place?.label
              ?? `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
            onChange({
              name: label,
              query: label,
              lat: latitude,
              lng: longitude,
            });
          })
          .catch(() => {
            onChange({
              name: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
              query: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
              lat: latitude,
              lng: longitude,
            });
          })
          .finally(() => {
            setIsLocating(false);
          });
      },
      () => {
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  return (
    <div className="relative">
      <TextInput
        label="Where?"
        description="A tap on a suggestion is enough; the map follows."
        value={value.name}
        placeholder="Search a place or paste an address"
        isLoading={isSearching}
        hasClear
        onChange={(next) => {
          onChange({ name: next, query: next, lat: null, lng: null });
          if (skipNextSearchRef.current) {
            skipNextSearchRef.current = false;
            return;
          }
          search(next);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && suggestions.length > 0) {
            event.preventDefault();
            setSuggestions((current) => current.slice(1));
          }
        }}
        onEnter={() => {
          const first = suggestions[0];
          if (first) {
            choose(first);
          }
        }}
      />
      <button
        type="button"
        onClick={locate}
        className="absolute top-0 right-0 text-[11px] tracking-[0.08em] text-[var(--so-ink-faint)] uppercase transition-colors hover:text-[var(--so-ink)]"
      >
        {isLocating ? "Locating…" : "Use my location"}
      </button>

      {isOpen && suggestions.length > 0 ? (
        <ul className="absolute z-30 mt-1 w-full list-none border border-[var(--so-line)] bg-[var(--so-surface)] p-0 shadow-[0_18px_40px_-24px_rgba(20,23,15,0.35)]">
          {suggestions.map((suggestion) => (
            <li key={`${suggestion.placeId ?? ""}${suggestion.label}`}>
              <button
                type="button"
                className="w-full border-b border-[var(--so-line)] px-3 py-2.5 text-left text-[13px] text-[var(--so-ink)] last:border-b-0 hover:bg-[var(--so-surface-muted)]"
                onClick={() => {
                  choose(suggestion);
                }}
              >
                {suggestion.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
