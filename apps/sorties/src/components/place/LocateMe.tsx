import type { Point } from "../../lib/place/place";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { StudioUnsupported } from "@shikanime-studio/design";
import { useId, useState } from "react";
import { useHasLocation } from "../../hooks/useHasLocation";
import { useWords } from "../../i18n/messages";

/** Most sorties begin near who plans them. */
export function LocateMe({ onFound }: { onFound: (point: Point) => void }) {
  const t = useWords();
  const toast = useToast();
  const hasLocation = useHasLocation();
  const unsupported = useId();
  const [isLocating, setIsLocating] = useState(false);

  function locate() {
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
    <>
      <Button
        aria-describedby={hasLocation ? undefined : unsupported}
        isDisabled={!hasLocation}
        isLoading={isLocating}
        label={t(isLocating ? "place.locating" : "place.locate")}
        onClick={locate}
        size="sm"
        variant="secondary"
      />
      {hasLocation ? null : (
        <StudioUnsupported
          help={t("place.unsupportedHelp")}
          id={unsupported}
          what={t("place.unsupported")}
        />
      )}
    </>
  );
}
