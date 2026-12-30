import type { Plan, SharedSortie } from "../../lib/types";
import { StudioPanel } from "@shikanime-studio/design";
import { Users } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { CallSheet } from "../cast/CallSheet";
import { InvitePeople } from "../people/InvitePeople";
import { JoinControls } from "../sortie/JoinControls";
import { OutingPeople } from "./OutingPeople";

/** Who goes, and how to be one of them. */
export function SharedPeople({
  sortie,
  invite,
  plan,
  isAnswered,
  isOver,
  isSignedIn,
}: {
  sortie: SharedSortie;
  invite: string | undefined;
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
  const isShoot = sortie.kind === "shoot";
  return (
    <StudioPanel
      icon={<Users />}
      label={isShoot ? t("people.cast") : t("people.title")}
    >
      {isShoot ? (
        <CallSheet cast={sortie.cast} joined={sortie.attendees} />
      ) : (
        <OutingPeople sortie={sortie} />
      )}
      {isAnswered ? (
        <JoinControls
          invite={isOver ? invite : undefined}
          isOver={isOver}
          isSignedIn={isSignedIn}
          sortie={sortie}
          standing={standing}
        />
      ) : null}
      {plan && standing === "owner" && !isOver ? (
        <InvitePeople
          guests={plan.guests}
          id={sortie.id}
          token={sortie.shareToken}
        />
      ) : null}
    </StudioPanel>
  );
}
