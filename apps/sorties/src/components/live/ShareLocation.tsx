import { Button } from "@astryxdesign/core/Button";
import { useWords } from "../../i18n/messages";
import { Sharing } from "../../lib/live/watching";
import { Needing } from "../needs/Needing";

const said = {
  Denied: "live.denied",
  Off: "live.hint",
  On: "live.hint",
  Refused: "live.refused",
} as const satisfies Record<Sharing["_tag"], string>;

/** Starts and ends sharing one's own position, and says what went wrong. */
export function ShareLocation({
  sharing,
  isNext,
  onStart,
  onStop,
}: {
  sharing: Sharing;
  /** Whether it is the one thing to do now. */
  isNext: boolean;
  onStart: () => void;
  onStop: () => void;
}) {
  const t = useWords();
  const isSharing = Sharing.$is("On")(sharing);
  return (
    <div className="flex flex-col items-start gap-2">
      <Needing of="location">
        {(off) => (
          <Button
            {...off}
            label={t(isSharing ? "live.stop" : "live.start")}
            onClick={isSharing ? onStop : onStart}
            size="sm"
            variant={isNext && !isSharing ? "primary" : "secondary"}
          />
        )}
      </Needing>
      <p className="text-secondary text-sm">{t(said[sharing._tag])}</p>
    </div>
  );
}
