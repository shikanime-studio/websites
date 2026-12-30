import type { RecordOfFade, Work } from "../../lib/troubleshooting/record";
import { useLocale } from "@astryxdesign/core/i18n";
import { useDuration } from "../../hooks/useDuration";
import { useWords } from "../../i18n/messages";
import { oldestOf, spreadOf } from "../../lib/troubleshooting/record";
import { TroublePart } from "./TroublePart";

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
      title={t("trouble.work")}
      empty={isEmpty && t("trouble.workNone")}
    >
      <dl className="m-0 flex flex-col gap-1">
        {Array.from(work, ([name, done]) => (
          <WorkRow key={name} name={name} work={done} />
        ))}
      </dl>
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
    </div>
  );
}

/** Since when, rather than for how long: nothing here ticks. */
function RunningNow({ name, since }: { name: string; since: number }) {
  const t = useWords();
  const locale = useLocale();
  return (
    <p className="text-xs text-secondary m-0">
      {t("trouble.running", {
        name,
        time: new Date(since).toLocaleTimeString(locale),
      })}
    </p>
  );
}
