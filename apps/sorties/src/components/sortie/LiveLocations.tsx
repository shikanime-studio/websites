import type { SharedLocation } from "../../lib/sortie/live";
import { Button } from "@astryxdesign/core/Button";
import { useLocale } from "@astryxdesign/core/i18n";
import { Option, Schema } from "effect";
import { useEffect, useRef, useState } from "react";
import { useWords } from "../../i18n/messages";
import { formatRelative } from "../../lib/format";
import { SharedLocations, shareLive } from "../../lib/sortie/live";
import { Panel } from "../Panel";

const readLocations = Schema.decodeUnknownOption(SharedLocations);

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
  const t = useWords();
  const lang = useLocale();
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locations, setLocations] = useState<readonly SharedLocation[] | null>(
    null,
  );
  const endRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      fetch(`/api/share/${token}/location`)
        .then(async (response) => {
          const answer = response.ok
            ? readLocations(await response.json())
            : Option.none();
          return Option.isSome(answer) ? answer.value.locations : [];
        })
        .then((found) => {
          if (!cancelled) setLocations(found);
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

  // Going to another page and closing this one both end it.
  useEffect(() => {
    const end = () => {
      endRef.current?.();
      endRef.current = null;
      setSharing(false);
    };
    window.addEventListener("pagehide", end);
    return () => {
      window.removeEventListener("pagehide", end);
      end();
    };
  }, [token]);

  function start() {
    if (!("geolocation" in navigator)) {
      setError(t("live.unsupported"));
      return;
    }
    setError(null);
    endRef.current = shareLive({
      geolocation: navigator.geolocation,
      send: async (position) => {
        const response = await fetch(`/api/share/${token}/location`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(position),
        });
        if (!response.ok) throw new Error(String(response.status));
      },
      clear: async () => {
        const address = `/api/share/${token}/location`;
        // A fetch dies with the page. If the beacon is lost too, the position
        // goes when it is no longer sent.
        if (navigator.sendBeacon(address, JSON.stringify({ stop: true }))) {
          return;
        }
        await fetch(address, { method: "DELETE", keepalive: true });
      },
      onError: (reason) => {
        setError(t(reason === "denied" ? "live.denied" : "live.failed"));
        if (reason === "denied") forget();
      },
    });
    setSharing(true);
  }

  function forget() {
    endRef.current = null;
    setSharing(false);
    setLocations(
      (current) => current?.filter((item) => item.name !== myName) ?? [],
    );
  }

  function stop() {
    endRef.current?.();
    forget();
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
                  {formatRelative(item.updatedAt, lang)}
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
