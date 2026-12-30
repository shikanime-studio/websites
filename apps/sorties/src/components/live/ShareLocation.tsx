import type { Sharing } from "../../hooks/useLivePositions";
import { Button } from "@astryxdesign/core/Button";
import { useWords } from "../../i18n/messages";
import { Needing } from "../needs/Needing";

const said = {
  denied: "live.denied",
  off: "live.hint",
  on: "live.hint",
  refused: "live.refused",
} as const satisfies Record<Sharing, string>;

/** Starts and ends sharing one's own position, and says what went wrong. */
export function ShareLocation({
  sharing,
  onStart,
  onStop,
}: {
  sharing: Sharing;
  onStart: () => void;
  onStop: () => void;
}) {
  const t = useWords();
  const isSharing = sharing === "on";
  return (
    <div className="flex flex-col items-start gap-2">
      <Needing of="location">
        {(off) => (
          <Button
            {...off}
            label={t(isSharing ? "live.stop" : "live.start")}
            onClick={isSharing ? onStop : onStart}
            size="sm"
            variant={isSharing ? "secondary" : "primary"}
          />
        )}
      </Needing>
      <p className="text-secondary text-sm">{t(said[sharing])}</p>
    </div>
  );
}
