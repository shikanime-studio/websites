import { Button } from "@astryxdesign/core/Button";
import { useLocale, useTranslator } from "@astryxdesign/core/i18n";
import { useEffect, useRef, useState } from "react";
import { formatRelative } from "../lib/format";
import { Panel } from "./Panel";

interface SharedLocation {
  name: string;
  lat: number;
  lng: number;
  accuracy: number | null;
  updatedAt: string;
}

/** Where people are on the day: each one's choice, for everyone with the link. */
export function LiveLocations({
  canShare,
  myName,
  token,
}: {
  canShare: boolean;
  myName: string | null;
  token: string;
}) {
  const t = useTranslator();
  const lang = useLocale();
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locations, setLocations] = useState<SharedLocation[] | null>(null);
  const watchRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      fetch(`/api/share/${token}/location`)
        .then(async (response) =>
          response.ok
            ? ((await response.json()) as { locations: SharedLocation[] })
            : { locations: [] },
        )
        .then((body) => {
          if (!cancelled) setLocations(body.locations);
        })
        .catch(() => {});
    };
    load();
    const timer = setInterval(load, 30_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [token]);

  useEffect(
    () => () => {
      if (watchRef.current !== null) {
        navigator.geolocation.clearWatch(watchRef.current);
      }
    },
    [],
  );

  function start() {
    if (!("geolocation" in navigator)) {
      setError(t("live.unsupported"));
      return;
    }
    setError(null);
    watchRef.current = navigator.geolocation.watchPosition(
      (position) => {
        void fetch(`/api/share/${token}/location`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracy: position.coords.accuracy,
          }),
        })
          .then((response) => {
            if (!response.ok) throw new Error(String(response.status));
          })
          .catch(() => {
            setError(t("live.failed"));
          });
      },
      () => {
        setError(t("live.denied"));
        setSharing(false);
      },
      { enableHighAccuracy: true, maximumAge: 15_000 },
    );
    setSharing(true);
  }

  function stop() {
    if (watchRef.current !== null) {
      navigator.geolocation.clearWatch(watchRef.current);
      watchRef.current = null;
    }
    setSharing(false);
    void fetch(`/api/share/${token}/location`, {
      method: "DELETE",
    });
    setLocations(
      (current) =>
        current?.filter((item) => item.name !== myName) ?? [],
    );
  }

  return (
    <Panel
      aside={sharing ? <span className="studio-led studio-led--pulse" /> : null}
      label={t("live.title")}
    >
      {locations && locations.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {locations.map((item) => (
            <li
              className="flex items-center justify-between gap-3 text-sm"
              key={item.name}
            >
              <span className="min-w-0 truncate">
                {item.name}
                <span className="text-secondary">
                  {" · "}
                  {formatRelative(new Date(item.updatedAt), lang)}
                </span>
              </span>
              <a
                className="text-accent underline"
                href={`https://www.google.com/maps?q=${item.lat},${item.lng}`}
                rel="noopener noreferrer"
                target="_blank"
              >
                {t("live.map")}
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-secondary text-sm">{t("live.none")}</p>
      )}
      {canShare ? (
        <div className="flex flex-col items-start gap-2">
          <Button
            label={sharing ? t("live.stop") : t("live.start")}
            onClick={sharing ? stop : start}
            size="sm"
            variant="secondary"
          />
          <p className="text-secondary text-sm">{error ?? t("live.hint")}</p>
        </div>
      ) : null}
    </Panel>
  );
}
