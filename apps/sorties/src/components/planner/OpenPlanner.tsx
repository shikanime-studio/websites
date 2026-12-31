import type { ComponentProps } from "react";
import type { PageForm } from "../../lib/sortie/page-search";
import type { Plan } from "../../lib/types";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { useState } from "react";
import { useFreshPlan } from "../../hooks/useFreshPlan";
import { usePageForm } from "../../hooks/usePageForm";
import { usePlanCalls } from "../../hooks/usePlanCalls";
import { useWords } from "../../i18n/messages";
import { Agenda } from "./Agenda";
import { CalendarsRead } from "./CalendarsRead";
import { ConnectCalendar } from "./ConnectCalendar";
import { OwnDate } from "./OwnDate";
import { PlannerMenu } from "./PlannerMenu";
import { WindowForm } from "./WindowForm";

interface OpenPlannerProps {
  plan: Plan;
  token: string;
  windowStartsOn: string;
}

/** What to do with the agenda, and what is rarely needed behind a menu. */
function PlannerBar(props: ComponentProps<typeof PlannerMenu>) {
  const t = useWords();
  const { people, viewer } = props.plan;
  const isOwner = viewer === "owner";
  const hasCalendars = people.some(({ calendar }) => calendar !== "unshared");
  return isOwner || hasCalendars ? (
    <div className="flex items-center justify-between gap-3">
      <p className="text-sm">{isOwner ? t("plan.press") : null}</p>
      <PlannerMenu {...props} />
    </div>
  ) : null;
}

/** The form that was asked for: the days to look in, or a time to type. */
function PlannerForm({
  form,
  isBusy,
  onChoose,
  onDone,
  plan: { durationMinutes, timezone, windowDays },
  token,
  windowStartsOn,
}: {
  form: PageForm | null;
  isBusy: boolean;
  onChoose: (startsAt: number) => Promise<boolean>;
  onDone: () => void;
} & OpenPlannerProps) {
  if (form === "days") {
    return (
      <WindowForm
        initial={{ windowStartsOn, windowDays, durationMinutes }}
        onSaved={onDone}
        token={token}
      />
    );
  }
  return form === "time" ? (
    <OwnDate
      isBusy={isBusy}
      onChoose={async (startsAt) => {
        const isSet = await onChoose(startsAt);
        if (isSet) onDone();
        return isSet;
      }}
      timeZone={timezone}
      token={token}
    />
  ) : null;
}

/** Sets the date, and writes it in the calendar of who asked for that. */
function useChoosing({ plan, token }: OpenPlannerProps) {
  const { isBusy, choose } = usePlanCalls(token);
  const [writeEvent, setWriteEvent] = useState(false);
  const onChoose = (startsAt: number) =>
    choose(startsAt, plan.canWriteEvent && writeEvent);
  return { isBusy, onChoose, writeEvent, setWriteEvent };
}

/** The agenda to press a time on, and below it whose calendars it goes by. */
export function OpenPlanner(props: OpenPlannerProps) {
  const t = useWords();
  const { plan, token, windowStartsOn } = props;
  const { isBusy, onChoose, writeEvent, setWriteEvent } = useChoosing(props);
  const { isReading, readAgain, trouble } = useFreshPlan(token, plan);
  const { form, open, leaveWeek } = usePageForm();
  // Around a date that is set, the planner itself was asked for.
  const planner = plan.startsLocal === null ? null : "date";
  const reading = {
    isReading,
    onReadAgain: () => {
      void readAgain();
    },
    plan,
  };
  return (
    <div className="flex flex-col gap-4">
      <PlannerBar
        {...reading}
        onAsk={(asked) => {
          open(asked === form ? planner : asked);
        }}
      />
      <PlannerForm
        {...{ ...props, form, isBusy, onChoose }}
        onDone={() => leaveWeek(planner)}
      />
      {plan.viewer === "owner" && plan.canWriteEvent ? (
        <CheckboxInput
          label={t("plan.writeEvent")}
          onChange={setWriteEvent}
          value={writeEvent}
        />
      ) : null}
      <Agenda
        isBusy={isBusy}
        onChoose={(startsAt) => {
          // The weeks are counted from the date from now on.
          void onChoose(startsAt).then((isSet) => {
            if (isSet) leaveWeek(form);
          });
        }}
        plan={plan}
        windowStartsOn={windowStartsOn}
      />
      <CalendarsRead plan={plan} />
      <ConnectCalendar {...reading} trouble={trouble} />
    </div>
  );
}
