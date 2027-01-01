import type { Plan } from "../../lib/types";
import { useState } from "react";
import { useWeekInAddress } from "../../hooks/useWeekInAddress";
import { useWords } from "../../i18n/messages";
import { PAGE_POLICY } from "../../lib/config";
import {
  agendaWeek,
  firstDayOf,
  openingWeek,
  weekOf,
  weeksOf,
  weekWithin,
} from "../../lib/planner/agenda";
import {
  buildDays,
  chosenInterval,
  findOpenings,
} from "../../lib/planner/planner";
import { wallTime } from "../../lib/planner/zone";
import { AgendaLegend } from "./AgendaLegend";
import { AgendaWeek } from "./AgendaWeek";
import { WeekBar } from "./WeekBar";

/** The week that shows: the one in the address, or where the date may be. */
function useShownWeek(plan: Plan, start: string, now: number) {
  const { week: asked, showWeek } = useWeekInAddress();
  const today = wallTime(now, plan.timezone).slice(0, 10);
  const window = { start, days: plan.windowDays };
  const weeks = weeksOf(window, today, {
    ...PAGE_POLICY,
    canChoose: plan.viewer === "owner",
  });
  const week =
    asked === null
      ? openingWeek(window, today, plan.startsLocal?.slice(0, 10) ?? null)
      : weekWithin(weekOf(asked, start), weeks);
  const show = (next: number) => {
    showWeek(firstDayOf(next, start));
  };
  return { week, weeks, show };
}

/** When people are free, a week at a time. Who runs it presses a time to set it. */
export function Agenda({
  plan,
  windowStartsOn,
  isBusy,
  onChoose,
}: {
  plan: Plan;
  windowStartsOn: string;
  isBusy: boolean;
  onChoose: (startsAt: number) => void;
}) {
  const t = useWords();
  // The page is redrawn when a calendar is read, which is often enough.
  const [now] = useState(() => Date.now());
  const canChoose = plan.viewer === "owner";
  const { week, weeks, show } = useShownWeek(plan, windowStartsOn, now);
  const people = plan.people.filter((person) => person.calendar === "read");
  if (people.length === 0 && !canChoose) {
    return <p className="text-secondary text-sm">{t("plan.noneRead")}</p>;
  }
  const window = { start: windowStartsOn, days: plan.windowDays };
  const days = agendaWeek(window, week, plan.timezone, people, PAGE_POLICY);
  const chosen = chosenInterval(plan);
  return (
    <section aria-label={t("plan.agenda")} className="flex flex-col gap-3">
      <WeekBar days={days} onChange={show} week={week} weeks={weeks} />
      <AgendaWeek
        chosen={chosen}
        days={days}
        isBusy={isBusy}
        now={now}
        onChoose={canChoose ? onChoose : null}
        total={people.length}
      />
      <AgendaLegend
        hasDate={chosen !== null}
        isRead={days.some((day) => day.isRead)}
        isUnread={people.length > 0 && days.some((day) => !day.isRead)}
      />
      <Read now={now} people={people} plan={plan} start={windowStartsOn} />
    </section>
  );
}

/** Whose calendars it goes by, and whether any time suits them all. */
function Read({
  plan,
  people,
  start,
  now,
}: {
  plan: Plan;
  people: Plan["people"];
  start: string;
  now: number;
}) {
  const t = useWords();
  if (people.length === 0) return null;
  const { windowDays, timezone: timeZone, durationMinutes } = plan;
  const openings = findOpenings({
    days: buildDays({
      ...{ start, days: windowDays, timeZone, people },
      hours: PAGE_POLICY,
    }),
    people,
    durationMinutes,
    notBefore: now,
  });
  return (
    <>
      <p className="text-secondary text-sm">
        {t("plan.readCount", {
          read: String(people.length),
          total: String(plan.people.length + plan.guests.length),
        })}
      </p>
      {openings.length === 0 ? (
        <p className="text-sm">{t("plan.noOpening")}</p>
      ) : null}
    </>
  );
}
