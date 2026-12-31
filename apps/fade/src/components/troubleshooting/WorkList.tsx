import type { RecordOfFade, Work } from "../../lib/troubleshooting/record";
import { useLocale } from "@astryxdesign/core/i18n";
import { useDuration } from "../../hooks/useDuration";
import { useWords } from "../../i18n/messages";
import { DurationMarks, durationPlace } from "../../lib/troubleshooting/graphs";
import { oldestOf, spreadOf } from "../../lib/troubleshooting/record";
import { TroublePart } from "./TroublePart";
import { WorkTimes } from "./WorkTimes";

/** Every kind of request to the workers, by the name it has in the code. */
export function WorkList({
  work,
  running,
}: Pick<RecordOfFade, "running" | "work">) {
  const t = useWords();
  const oldest = oldestOf(running);
  const isEmpty = work.size === 0 && !oldest;
  return (
    <TroublePart
      heading="h4"
      title={t("trouble.work")}
      empty={isEmpty && t("trouble.workNone")}
    >
      <dl className="m-0 flex flex-col gap-2">
        {Array.from(work, ([name, done]) => (
          <WorkRow key={name} name={name} work={done} />
        ))}
      </dl>
      {work.size > 0 && <DurationScale />}
      {oldest && <RunningNow {...oldest} />}
    </TroublePart>
  );
}

function WorkRow({ name, work }: { name: string; work: Work }) {
  const t = useWords();
  const duration = useDuration();
  const { count, failed, failure = "", took } = work;
  const spread = spreadOf(took);
  return (
    <div className="flex flex-wrap gap-x-2">
      <dt className="font-mono">{name}</dt>
      <dd className="text-secondary m-0 tabular-nums">
        {t("trouble.workTimes", { count })}
        {spread && (
          <>
            {", "}
            {t("trouble.workMostly", { time: duration(spread.median) })},{" "}
            {t("trouble.workSlowest", { time: duration(spread.slowest) })}
          </>
        )}
        {failed > 0 && (
          <span className="text-primary font-medium">
            {", "}
            {t("trouble.workFailed", { count: failed, name: failure })}
          </span>
        )}
      </dd>
      {spread && (
        <dd className="m-0 w-full">
          <WorkTimes took={took} median={spread.median} />
        </dd>
      )}
    </div>
  );
}

/** The one scale that all times above are on. */
function DurationScale() {
  const duration = useDuration();
  return (
    <div
      aria-hidden
      className="text-secondary relative h-4 text-[10px] whitespace-nowrap"
    >
      {DurationMarks.map((mark) => (
        <span
          key={mark}
          className="absolute"
          style={{ left: `${durationPlace(mark) * 100}%` }}
        >
          {duration(mark)}
        </span>
      ))}
    </div>
  );
}

/** Since when, rather than for how long: nothing here ticks. */
function RunningNow({ name, since }: { name: string; since: number }) {
  const t = useWords();
  const locale = useLocale();
  return (
    <p className="text-secondary m-0">
      {t("trouble.running", {
        name,
        time: new Date(since).toLocaleTimeString(locale),
      })}
    </p>
  );
}
