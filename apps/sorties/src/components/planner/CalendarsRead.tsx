import type { Plan } from "../../lib/types";
import { StudioFact, StudioFacts } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";

/** Who takes part, and whether their calendar could be read. */
export function CalendarsRead({ plan }: { plan: Plan }) {
  const t = useWords();
  // Alone and without a calendar, there is nothing to tell them of themselves.
  const isAlone = plan.people.length + plan.guests.length < 2;
  if (isAlone && plan.people.every(({ calendar }) => calendar === "unshared"))
    return null;
  return (
    <StudioFacts>
      {plan.people.map((person) => (
        <StudioFact
          key={person.id}
          light={person.calendar === "read" ? "on" : "off"}
          name={person.name}
        >
          {t(`plan.state.${person.calendar}`)}
        </StudioFact>
      ))}
      {plan.guests.map((guest) => (
        <StudioFact
          key={guest.email}
          light="off"
          name={guest.name || guest.email}
        >
          {t("plan.state.invited")}
        </StudioFact>
      ))}
    </StudioFacts>
  );
}
