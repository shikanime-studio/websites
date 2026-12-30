import type { AgendaDay } from "../../lib/planner/agenda";
import type { Interval } from "../../lib/planner/planner";
import { useGridFocus } from "@astryxdesign/core/hooks";
import { useLocale } from "@astryxdesign/core/i18n";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useWords } from "../../i18n/messages";
import { formatDay } from "../../lib/format";
import { lookOf, WEEK } from "../../lib/planner/agenda";
import { FIRST_HOUR } from "../../lib/planner/planner";
import { AgendaHour } from "./AgendaHour";

/** What the clock shows at the start of a row. */
const clockOf = (row: number): string =>
  `${String(FIRST_HOUR + row).padStart(2, "0")}:00`;

/** Seven days side by side, hour by hour. The darker, the more are busy. */
export function AgendaWeek({
  days,
  total,
  chosen,
  now,
  isBusy,
  onChoose,
}: {
  days: readonly AgendaDay[];
  /** How many calendars were read. */
  total: number;
  chosen: Interval | null;
  now: number;
  isBusy: boolean;
  /** Null for who only looks. */
  onChoose: ((startsAt: number) => void) | null;
}) {
  const t = useWords();
  const lang = useLocale();
  const { isDisabled = false } = useOnlineOnly();
  const { gridRef, handleKeyDown, handleFocus } = useGridFocus<HTMLDivElement>({
    columns: WEEK,
    cellSelector: "button",
    isCellFocusable: (cell) => !cell.hasAttribute("disabled"),
    hasRovingTabIndex: true,
  });
  const names = days.map(({ date }) =>
    formatDay(date, lang, { weekday: "short", day: "numeric", month: "long" }),
  );
  return (
    <div
      aria-label={t("plan.gridLabel")}
      className="calendar-week"
      onFocus={handleFocus}
      onKeyDown={handleKeyDown}
      ref={gridRef}
      role={onChoose ? "grid" : "table"}
    >
      <DayNames days={days} />
      {days[0]?.hours.map((first, row) => (
        <div className="contents" key={first.startsAt} role="row">
          <span className="studio-label calendar-hour" role="rowheader">
            {clockOf(row)}
          </span>
          {days.map(({ date, isRead, hours }, column) => {
            const hour = hours[row];
            return hour ? (
              <AgendaHour
                busy={hour.busyIds.length}
                isDisabled={isBusy || isDisabled}
                key={date}
                look={lookOf(hour, {
                  isRead,
                  hasCalendars: total > 0,
                  chosen,
                  now,
                })}
                name={`${names[column] ?? date}, ${clockOf(row)}`}
                onChoose={
                  onChoose &&
                  (() => {
                    onChoose(hour.startsAt);
                  })
                }
                total={total}
              />
            ) : null;
          })}
        </div>
      ))}
    </div>
  );
}

function DayNames({ days }: { days: readonly AgendaDay[] }) {
  const lang = useLocale();
  return (
    <div className="contents" role="row">
      <span role="cell" />
      {days.map(({ date }) => (
        <span
          className="pb-2 text-center text-xs"
          key={date}
          role="columnheader"
        >
          <span className="text-secondary block">
            {formatDay(date, lang, { weekday: "short" })}
          </span>
          {Number(date.slice(8))}
        </span>
      ))}
    </div>
  );
}
