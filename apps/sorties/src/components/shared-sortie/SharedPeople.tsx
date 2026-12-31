import type { Plan, SharedSortie } from "../../lib/types";
import { StudioFact, StudioFacts, StudioPanel } from "@shikanime-studio/design";
import { Users } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { InvitePeople } from "../people/InvitePeople";
import { JoinControls } from "../sortie/JoinControls";

/** Who goes, and how to be one of them. */
export function SharedPeople({
  sortie,
  plan,
  isAnswered,
  isOver,
  isSignedIn,
}: {
  sortie: SharedSortie;
  /** With who they are to this sortie. */
  plan: Plan | null;
  /** Whether they are not asked to come at the top of the page. */
  isAnswered: boolean;
  /** Nobody is invited to what is over. */
  isOver: boolean;
  isSignedIn: boolean;
}) {
  const t = useWords();
  const standing = plan?.viewer ?? "visitor";
  return (
    <StudioPanel icon={<Users />} label={t("people.title")}>
      <StudioFacts>
        <StudioFact label={t("people.organiser")}>
          {sortie.organiserName}
        </StudioFact>
        {sortie.attendees.map((name) => (
          <StudioFact key={name} label={t("people.joined")}>
            {name}
          </StudioFact>
        ))}
      </StudioFacts>
      {isAnswered ? (
        <JoinControls
          isOver={isOver}
          isSignedIn={isSignedIn}
          sortie={sortie}
          standing={standing}
        />
      ) : null}
      {plan && standing === "owner" && !isOver ? (
        <InvitePeople guests={plan.guests} token={sortie.shareToken} />
      ) : null}
    </StudioPanel>
  );
}
