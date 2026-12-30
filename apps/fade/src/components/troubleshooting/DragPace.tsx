import type { Drag } from "../../lib/troubleshooting/record";
import { useDuration } from "../../hooks/useDuration";
import { useWords } from "../../i18n/messages";
import { paceOf } from "../../lib/troubleshooting/record";
import { TroublePart } from "./TroublePart";

/** How smooth the last drags were. */
export function DragPace({ drags }: { drags: readonly Drag[] }) {
  const t = useWords();
  const duration = useDuration();
  const pace = paceOf(drags);
  return (
    <TroublePart
      title={t("trouble.pace")}
      empty={!pace && t("trouble.paceNone")}
    >
      {pace && (
        <p className="text-xs m-0 tabular-nums">
          {t("trouble.frames", { count: Math.round(pace.framesPerSecond) })},{" "}
          {t("trouble.longest", { time: duration(pace.longest) })}
        </p>
      )}
    </TroublePart>
  );
}
