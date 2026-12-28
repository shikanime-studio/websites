import type { Plan } from "../../lib/types";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { useState } from "react";
import { usePlanCalls } from "../../hooks/usePlanCalls";
import { useWords } from "../../i18n/messages";
import { Panel } from "../pages/Panel";
import { CalendarsRead } from "./CalendarsRead";
import { ClashBanner } from "./ClashBanner";
import { ConnectCalendar } from "./ConnectCalendar";
import { EventLink } from "./EventLink";
import { Openings } from "./Openings";
import { OwnDate } from "./OwnDate";
import { PlannerMenu } from "./PlannerMenu";
import { WindowForm } from "./WindowForm";
import { WindowLine } from "./WindowLine";

/** The days to choose from, who is free, and the date once there is one. */
export function OpenPlanner({
  plan,
  token,
  windowStart,
}: {
  plan: Plan;
  token: string;
  windowStart: string;
}) {
  const t = useWords();
  const isOwner = plan.viewer === "owner";
  const { isBusy, choose } = usePlanCalls(token);
  const [isChanging, setIsChanging] = useState(false);
  const [writeEvent, setWriteEvent] = useState(false);
  const { windowDays, durationMinutes } = plan;
  const days = { windowStart, windowDays, durationMinutes };
  const onChoose = (startsAt: number) => {
    void choose(startsAt, plan.canWriteEvent && writeEvent);
  };
  return (
    <Panel
      aside={
        <PlannerMenu
          onChangeWindow={() => {
            setIsChanging((current) => !current);
          }}
          plan={plan}
          token={token}
        />
      }
      label={t("plan.title")}
    >
      <WindowLine value={days} />
      {isChanging ? (
        <WindowForm
          initial={days}
          onSaved={() => {
            setIsChanging(false);
          }}
          token={token}
        />
      ) : null}
      <ClashBanner plan={plan} />
      <CalendarsRead plan={plan} />
      <ConnectCalendar plan={plan} />
      <Openings
        isBusy={isBusy}
        onChoose={onChoose}
        plan={plan}
        windowStart={windowStart}
      />
      {isOwner ? (
        <OwnDate isBusy={isBusy} onChoose={onChoose} timeZone={plan.timezone} />
      ) : null}
      {isOwner && plan.canWriteEvent ? (
        <CheckboxInput
          label={t("plan.writeEvent")}
          onChange={setWriteEvent}
          value={writeEvent}
        />
      ) : null}
      <EventLink href={plan.eventLink} />
    </Panel>
  );
}
