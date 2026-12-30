import type { SharedSortie } from "../../lib/types";
import { StudioFact, StudioFacts } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";

/** Who an outing is from, and who joined it. */
export function OutingPeople({ sortie }: { sortie: SharedSortie }) {
  const t = useWords();
  return (
    <StudioFacts>
      <StudioFact label={t("people.organiser")}>
        {sortie.photographerName}
      </StudioFact>
      {sortie.attendees.map((name) => (
        <StudioFact key={name} label={t("people.joined")}>
          {name}
        </StudioFact>
      ))}
    </StudioFacts>
  );
}
