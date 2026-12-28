import { Button } from "@astryxdesign/core/Button";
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
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        label={t(isSharing ? "live.stop" : "live.start")}
        onClick={isSharing ? onStop : onStart}
        size="sm"
        variant="secondary"
      />
      <p className="text-secondary text-sm">{error ?? t("live.hint")}</p>
    </div>
  );
}
