import type { Plan } from "../../lib/types";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { useState } from "react";
import { useFreshPlan } from "../../hooks/useFreshPlan";
import { usePlanCalls } from "../../hooks/usePlanCalls";
import { useWords } from "../../i18n/messages";
import { Agenda } from "./Agenda";
import { CalendarsRead } from "./CalendarsRead";
import { ConnectCalendar } from "./ConnectCalendar";
import { OwnDate } from "./OwnDate";
import { PlannerMenu } from "./PlannerMenu";
import { WindowForm } from "./WindowForm";

/** The agenda to press a time on, and below it whose calendars it goes by. */
export function OpenPlanner({
  plan,
  token,
  windowStartsOn,
}: {
  plan: Plan;
  token: string;
  windowStartsOn: string;
}) {
  const t = useWords();
  const isOwner = plan.viewer === "owner";
  const { isBusy, choose } = usePlanCalls(token);
  const { isReading, readAgain, trouble } = useFreshPlan(token, plan);
  const onReadAgain = () => {
    void readAgain();
  };
  const hasCalendars = plan.people.some(
    ({ calendar }) => calendar !== "unshared",
  );
  const [asked, setAsked] = useState<"days" | "time" | null>(null);
  const [writeEvent, setWriteEvent] = useState(false);
  const { windowDays, durationMinutes } = plan;
  const days = { windowStartsOn, windowDays, durationMinutes };
  const onChoose = (startsAt: number) => {
    void choose(startsAt, plan.canWriteEvent && writeEvent);
  };
  return (
    <div className="flex flex-col gap-4">
      {isOwner || hasCalendars ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm">{isOwner ? t("plan.press") : null}</p>
          <PlannerMenu
            isReading={isReading}
            onAsk={(form) => {
              setAsked((current) => (current === form ? null : form));
            }}
            onReadAgain={onReadAgain}
            plan={plan}
          />
        </div>
      ) : null}
      {asked === "days" ? (
        <WindowForm
          initial={days}
          onSaved={() => {
            setAsked(null);
          }}
          token={token}
        />
      ) : null}
      {asked === "time" ? (
        <OwnDate isBusy={isBusy} onChoose={onChoose} timeZone={plan.timezone} />
      ) : null}
      {isOwner && plan.canWriteEvent ? (
        <CheckboxInput
          label={t("plan.writeEvent")}
          onChange={setWriteEvent}
          value={writeEvent}
        />
      ) : null}
      <Agenda
        isBusy={isBusy}
        key={windowStartsOn}
        onChoose={onChoose}
        plan={plan}
        windowStartsOn={windowStartsOn}
      />
      <CalendarsRead plan={plan} />
      <ConnectCalendar
        isReading={isReading}
        onReadAgain={onReadAgain}
        plan={plan}
        trouble={trouble}
      />
    </div>
  );
}
