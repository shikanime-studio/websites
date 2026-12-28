import type { Point } from "../../lib/place/place";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useState } from "react";
import { useWords } from "../../i18n/messages";

/** Most sorties begin near who plans them. */
export function LocateMe({ onFound }: { onFound: (point: Point) => void }) {
  const t = useWords();
  const toast = useToast();
  const [isLocating, setIsLocating] = useState(false);

  function locate() {
    if (!("geolocation" in navigator)) {
      toast({ body: t("place.unsupported"), type: "error" });
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setIsLocating(false);
        onFound({ lat: coords.latitude, lng: coords.longitude });
      },
      () => {
        setIsLocating(false);
        toast({ body: t("place.denied"), type: "error" });
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  return (
    <Button
      isLoading={isLocating}
      label={t(isLocating ? "place.locating" : "place.locate")}
      onClick={locate}
      size="sm"
      variant="secondary"
    />
  );
}
