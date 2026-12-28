import type { SharedLocation } from "../lib/sortie/live";
import { useEffect, useRef, useState } from "react";
import { useWords } from "../i18n/messages";
import {
  forgetLocation,
  readLocations,
  sendLocation,
} from "../lib/sortie/ask-locations";
import { shareLive } from "../lib/sortie/live";

/** Where people are, read again every half minute, and one's own to share. */
export function useLiveLocations(token: string, myName: string | null) {
  const t = useWords();
  const [isSharing, setIsSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locations, setLocations] = useState<readonly SharedLocation[]>([]);
  const endRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let isOver = false;
    const load = () => {
      readLocations(token)
        .then((found) => {
          if (!isOver) setLocations(found);
        })
        .catch(() => {});
    };
    load();
    const timer = setInterval(load, 30_000);
    return () => {
      isOver = true;
      clearInterval(timer);
    };
  }, [token]);

  // Going to another page and closing this one both end it.
  useEffect(() => {
    const end = () => {
      endRef.current?.();
      endRef.current = null;
      setIsSharing(false);
    };
    window.addEventListener("pagehide", end);
    return () => {
      window.removeEventListener("pagehide", end);
      end();
    };
  }, [token]);

  function forget() {
    endRef.current = null;
    setIsSharing(false);
    setLocations((current) => current.filter((item) => item.name !== myName));
  }

  function start() {
    if (!("geolocation" in navigator)) {
      setError(t("live.unsupported"));
      return;
    }
    setError(null);
    endRef.current = shareLive({
      geolocation: navigator.geolocation,
      send: (position) => sendLocation(token, position),
      clear: () => forgetLocation(token),
      onError: (reason) => {
        setError(t(reason === "denied" ? "live.denied" : "live.failed"));
        if (reason === "denied") forget();
      },
    });
    setIsSharing(true);
  }

  function stop() {
    endRef.current?.();
    forget();
  }

  return { locations, isSharing, error, start, stop };
}
