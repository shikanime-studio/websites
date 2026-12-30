import type { Plan } from "../../lib/types";
import type { Dated } from "../sortie/AddToCalendar";
import type { FactsShown } from "./Facts";
import { Button } from "@astryxdesign/core/Button";
import { StudioPanel } from "@shikanime-studio/design";
import { CalendarDays } from "lucide-react";
import { usePageForm } from "../../hooks/usePageForm";
import { useWords } from "../../i18n/messages";
import { canPlan } from "../../lib/planner/planner";
import { PlaceButton } from "../place/PlaceButton";
import { ClashBanner } from "../planner/ClashBanner";
import { EventLink } from "../planner/EventLink";
import { Planner } from "../planner/Planner";
import { AddToCalendar } from "../sortie/AddToCalendar";
import { Facts } from "./Facts";

/**
 * When and where a sortie is, as one step: either can be settled first. The
 * planner is open until there is a date, and a press away after that.
 */
export function WhenWhere({
  sortie,
  plan,
  isOver,
}: {
  sortie: Dated & FactsShown;
  plan: Plan | null;
  isOver: boolean;
}) {
  const t = useWords();
  const { form, open } = usePageForm();
  const isAsked = form === "date" || form === "days" || form === "time";
  const isOpen = isAsked || sortie.startsLocal === null;
  return (
    <StudioPanel icon={<CalendarDays />} label={t("sortie.whenWhere")}>
      <Facts sortie={sortie} />
      {plan ? <ClashBanner plan={plan} /> : null}
      <div className="flex flex-wrap gap-2 empty:hidden">
        {plan && canPlan(plan) && sortie.startsLocal !== null ? (
          <Button
            aria-expanded={isOpen}
            label={t(plan.viewer === "owner" ? "plan.change" : "plan.look")}
            onClick={() => {
              open(isAsked ? null : "date");
            }}
            size="sm"
            variant="secondary"
          />
        ) : null}
        <Actions isOver={isOver} plan={plan} sortie={sortie} />
      </div>
      {plan && isOpen ? (
        <Planner plan={plan} token={sortie.shareToken} />
      ) : null}
    </StudioPanel>
  );
}

/** Setting the place, and taking the date to a calendar. */
function Actions({
  sortie,
  plan,
  isOver,
}: {
  sortie: Dated & FactsShown;
  plan: Plan | null;
  isOver: boolean;
}) {
  const isOwner = plan?.viewer === "owner";
  return (
    <>
      {isOwner ? <PlaceButton sortie={sortie} /> : null}
      {isOver ? null : (
        <AddToCalendar guests={isOwner ? plan.guests : []} sortie={sortie} />
      )}
      <EventLink href={plan?.googleEventUrl ?? null} />
    </>
  );
}
