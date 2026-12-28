import type { SharedSortie } from "../../lib/types";
import { useWords } from "../../i18n/messages";
import { Fact } from "../sortie/Fact";

/** Who an outing is from, and who joined it. */
export function OutingPeople({ sortie }: { sortie: SharedSortie }) {
  const t = useWords();
  return (
    <dl className="studio-readout">
      <Fact label={t("people.organiser")}>{sortie.photographerName}</Fact>
      {sortie.attendees.map((name) => (
        <Fact key={name} label={t("people.joined")}>
          {name}
        </Fact>
      ))}
    </dl>
  );
}
