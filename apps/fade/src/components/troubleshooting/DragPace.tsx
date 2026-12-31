import { useAtomValue } from "@effect/atom-react";
import { useDuration } from "../../hooks/useDuration";
import { useWords } from "../../i18n/messages";
import { PAGE_POLICY } from "../../lib/config";
import { framePaths, lastFrames } from "../../lib/troubleshooting/graphs";
import { paceOf } from "../../lib/troubleshooting/record";
import { recordAtom } from "../../lib/troubleshooting/troubleshooting-atoms";
import { BadMark } from "./BadMark";
import { Bars } from "./Bars";
import { TroublePart } from "./TroublePart";

/** How smooth the last drags were: a bar for each frame, as long as it took. */
export function DragPace() {
  const t = useWords();
  const duration = useDuration();
  const { drags } = useAtomValue(recordAtom);
  const pace = paceOf(drags);
  const { fine, slow } = framePaths(
    lastFrames(drags, PAGE_POLICY.record),
    PAGE_POLICY.record,
  );
  const frames =
    pace && t("trouble.frames", { count: Math.round(pace.framesPerSecond) });
  const longest =
    pace && t("trouble.longest", { time: duration(pace.longest) });
  return (
    <TroublePart title={t("trouble.pace")}>
      <p className="m-0 flex flex-wrap items-baseline justify-between gap-x-2 tabular-nums">
        <span className="text-base font-semibold">{frames ?? "–"}</span>
        <span className="text-secondary text-xs">{longest}</span>
      </p>
      <div className="relative h-16">
        <Bars
          bad={slow}
          label={frames ?? t("trouble.paceNone")}
          lines={[50, 100]}
          usual={fine}
        />
        {!pace && (
          <p className="text-secondary absolute inset-0 m-0 flex items-center text-xs">
            <span className="bg-body pr-2">{t("trouble.paceNone")}</span>
          </p>
        )}
      </div>
      <div className="text-secondary flex h-5 items-center text-xs">
        <BadMark
          label={t("trouble.slower", {
            count: PAGE_POLICY.record.fewestFrames,
          })}
        />
      </div>
    </TroublePart>
  );
}
