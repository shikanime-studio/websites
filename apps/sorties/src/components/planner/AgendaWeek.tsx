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

const wholeDay = { weekday: "short", day: "numeric", month: "long" } as const;

/** What the clock shows at the start of a row. */
const clockOf = (row: number): string =>
  `${String(FIRST_HOUR + row).padStart(2, "0")}:00`;

interface AgendaWeekProps {
  days: readonly AgendaDay[];
  /** How many calendars were read. */
  total: number;
  chosen: Interval | null;
  now: number;
  isBusy: boolean;
  /** Null for who only looks. */
  onChoose: ((startsAt: number) => void) | null;
}

/** Seven days side by side, hour by hour. The darker, the more are busy. */
export function AgendaWeek(props: AgendaWeekProps) {
  const t = useWords();
  const { days, onChoose } = props;
  const { gridRef, handleKeyDown, handleFocus } = useGridFocus<HTMLDivElement>({
    columns: WEEK,
    cellSelector: "button",
    isCellFocusable: (cell) => !cell.hasAttribute("disabled"),
    hasRovingTabIndex: true,
  });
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
      {days[0]?.hours.map(({ startsAt }, row) => (
        <HourRow key={startsAt} {...props} row={row} />
      ))}
    </div>
  );
}

/** One hour of each of the days. */
function HourRow({
  days,
  total,
  chosen,
  now,
  isBusy,
  onChoose,
  row,
}: { row: number } & AgendaWeekProps) {
  const lang = useLocale();
  const { isDisabled = false } = useOnlineOnly();
  const clock = clockOf(row);
  return (
    <div className="contents" role="row">
      <span className="studio-label calendar-hour" role="rowheader">
        {clock}
      </span>
      {days.map(({ date, isRead, hours }) => {
        const hour = hours[row];
        if (!hour) return null;
        const hasCalendars = total > 0;
        return (
          <AgendaHour
            busy={hour.busyIds.length}
            isDisabled={isBusy || isDisabled}
            key={date}
            look={lookOf(hour, { isRead, hasCalendars, chosen, now })}
            name={`${formatDay(date, lang, wholeDay)}, ${clock}`}
            onChoose={
              onChoose &&
              (() => {
                onChoose(hour.startsAt);
              })
            }
            total={total}
          />
        );
      })}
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
