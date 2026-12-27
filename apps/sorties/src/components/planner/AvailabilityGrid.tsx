import type { CSSProperties } from "react";
import type { Day, Interval, PersonBusy } from "../../lib/planner/planner";
import { useLocale } from "@astryxdesign/core/i18n";
import { Fragment } from "react";
import { useWords } from "../../i18n/messages";
import { formatDay } from "../../lib/format";
import { FIRST_HOUR, overlaps, SLOT_MINUTES } from "../../lib/planner/planner";

const WEEK = 7;
const PER_HOUR = 60 / SLOT_MINUTES;

/** Tells the style sheet which part of the people is free, from 0 to 1. */
const shade = (free: number): CSSProperties & { "--free": number } => ({
  "--free": free,
});

/**
 * Free time as a picture: a column for each day, and the darker, the more
 * people are free. It only illustrates. The times to choose from are listed
 * beside it, where they can be read out and clicked.
 */
export function AvailabilityGrid({
  days,
  people,
  chosen,
  now,
}: {
  days: readonly Day[];
  people: readonly PersonBusy[];
  chosen: Interval | null;
  now: number;
}) {
  const t = useWords();
  const lang = useLocale();
  const weeks = Array.from({ length: Math.ceil(days.length / WEEK) }, (_, i) =>
    days.slice(i * WEEK, (i + 1) * WEEK),
  );
  return (
    <figure className="flex flex-col gap-6">
      <div
        aria-label={t("plan.gridLabel")}
        className="grid gap-x-8 gap-y-6 lg:grid-cols-2"
        role="img"
      >
        {weeks.map((week) => (
          <div className="calendar-week" key={week[0]?.date}>
            <span />
            {Array.from({ length: WEEK }, (_, index) => {
              const date = week[index]?.date;
              return (
                <span className="pb-2 text-center text-xs" key={index}>
                  {date ? (
                    <>
                      <span className="text-secondary block">
                        {formatDay(date, lang, { weekday: "short" })}
                      </span>
                      {Number(date.slice(8))}
                    </>
                  ) : null}
                </span>
              );
            })}
            {week[0]?.slots.map((first, row) => (
              <Fragment key={first.startsAt}>
                <span className="studio-label calendar-hour -mt-1.5">
                  {row % (PER_HOUR * 3) === 0
                    ? `${String(FIRST_HOUR + row / PER_HOUR).padStart(2, "0")}:00`
                    : null}
                </span>
                {Array.from({ length: WEEK }, (_, index) => {
                  const slot = week[index]?.slots[row];
                  return slot ? (
                    <span
                      className={[
                        "calendar-cell",
                        chosen && overlaps(slot, chosen)
                          ? "calendar-cell--chosen"
                          : slot.startsAt < now
                            ? "calendar-cell--past"
                            : "",
                      ].join(" ")}
                      key={index}
                      style={shade(1 - slot.busyIds.length / people.length)}
                    />
                  ) : (
                    <span key={index} />
                  );
                })}
              </Fragment>
            ))}
          </div>
        ))}
      </div>
      <figcaption className="studio-label flex flex-wrap gap-x-5 gap-y-2">
        <Legend free={1} label={t("plan.legendFree")} />
        <Legend free={0} label={t("plan.legendBusy")} />
        {chosen ? (
          <span className="flex items-center gap-2">
            <span className="calendar-cell calendar-cell--chosen w-3" />
            {t("plan.legendChosen")}
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}

function Legend({ free, label }: { free: number; label: string }) {
  return (
    <span className="flex items-center gap-2">
      <span
        className="calendar-cell border-border w-3 border"
        style={shade(free)}
      />
      {label}
    </span>
  );
}
