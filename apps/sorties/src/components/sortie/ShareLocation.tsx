import { Button } from "@astryxdesign/core/Button";
import { StudioUnsupported } from "@shikanime-studio/design";
import { useId } from "react";
import { useHasLocation } from "../../hooks/useHasLocation";
import { useWords } from "../../i18n/messages";

/** Starts and ends sharing one's own position, and says what went wrong. */
export function ShareLocation({
  isSharing,
  error,
  onStart,
  onStop,
}: {
  isSharing: boolean;
  error: string | null;
  onStart: () => void;
  onStop: () => void;
}) {
  const t = useWords();
  const hasLocation = useHasLocation();
  const unsupported = useId();
  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          aria-describedby={hasLocation ? undefined : unsupported}
          isDisabled={!hasLocation}
          label={t(isSharing ? "live.stop" : "live.start")}
          onClick={isSharing ? onStop : onStart}
          size="sm"
          variant="secondary"
        />
        {hasLocation ? null : (
          <StudioUnsupported
            help={t("live.unsupportedHelp")}
            id={unsupported}
            what={t("live.unsupported")}
          />
        )}
      </div>
      <p className="text-secondary text-sm">{error ?? t("live.hint")}</p>
    </div>
  );
}
