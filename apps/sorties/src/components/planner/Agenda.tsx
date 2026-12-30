import type { Plan } from "../../lib/types";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { agendaWeek, openingWeek, weeksOf } from "../../lib/planner/agenda";
import {
  buildDays,
  chosenInterval,
  findOpenings,
} from "../../lib/planner/planner";
import { wallTime } from "../../lib/planner/zone";
import { AgendaLegend } from "./AgendaLegend";
import { AgendaWeek } from "./AgendaWeek";
import { WeekBar } from "./WeekBar";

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
  const today = wallTime(now, plan.timezone).slice(0, 10);
  const canChoose = plan.viewer === "owner";
  const window = { start: windowStartsOn, days: plan.windowDays };
  const [week, setWeek] = useState(() =>
    openingWeek(window, today, plan.startsLocal?.slice(0, 10) ?? null),
  );
  const people = plan.people.filter((person) => person.calendar === "read");
  if (people.length === 0 && !canChoose) {
    return <p className="text-secondary text-sm">{t("plan.noneRead")}</p>;
  }
  const days = agendaWeek(window, week, plan.timezone, people);
  const chosen = chosenInterval(plan);
  return (
    <section aria-label={t("plan.agenda")} className="flex flex-col gap-3">
      {canChoose ? <p className="text-sm">{t("plan.press")}</p> : null}
      <WeekBar
        days={days}
        onChange={setWeek}
        week={week}
        weeks={weeksOf(window, today, canChoose)}
      />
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
    days: buildDays({ start, days: windowDays, timeZone, people }),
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
