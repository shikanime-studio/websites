import type { Plan } from "../../lib/types";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import {
  buildDays,
  chosenInterval,
  findOpenings,
} from "../../lib/planner/planner";
import { AvailabilityGrid } from "./AvailabilityGrid";
import { OpeningList } from "./OpeningList";

/** When everyone whose calendar was read is free: as a picture and a list. */
export function Openings({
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
  const people = plan.people.filter((person) => person.calendar === "read");
  if (people.length === 0) {
    return (
      <p className="text-secondary border-border border border-dashed p-6 text-sm">
        {t("plan.noneRead")}
      </p>
    );
  }
  const days = buildDays({
    start: windowStartsOn,
    days: plan.windowDays,
    timeZone: plan.timezone,
    people,
  });
  const openings = findOpenings({
    days,
    people,
    durationMinutes: plan.durationMinutes,
    notBefore: now,
  });
  return (
    <>
      <AvailabilityGrid
        chosen={chosenInterval(plan)}
        days={days}
        now={now}
        people={people}
      />
      <div className="flex flex-col gap-1">
        <h3 className="studio-label">{t("plan.openings")}</h3>
        <p className="text-secondary text-sm">
          {t("plan.readCount", {
            read: String(people.length),
            total: String(plan.people.length + plan.guests.length),
          })}
        </p>
      </div>
      <OpeningList
        isBusy={isBusy}
        onChoose={onChoose}
        openings={openings}
        plan={plan}
      />
    </>
  );
}
