import type { Plan, SharedSortie } from "../../lib/types";
import { StudioLoading } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { CallSheet } from "../cast/CallSheet";
import { Panel } from "../pages/Panel";
import { InvitePeople } from "../people/InvitePeople";
import { JoinControls } from "../sortie/JoinControls";
import { OutingPeople } from "./OutingPeople";

/** Who goes, and how to be one of them. */
export function SharedPeople({
  sortie,
  invite,
  plan,
  isKnown,
  isOver,
  isSignedIn,
}: {
  sortie: SharedSortie;
  invite: string | undefined;
  /** With who they are to this sortie. */
  plan: Plan | null;
  /** Whether that is known yet. */
  isKnown: boolean;
  /** Nobody is invited to what is over. */
  isOver: boolean;
  isSignedIn: boolean;
}) {
  const t = useWords();
  const standing = plan?.viewer ?? "visitor";
  const isShoot = sortie.kind === "shoot";
  return (
    <Panel label={isShoot ? t("people.cast") : t("people.title")}>
      {isShoot ? (
        <CallSheet cast={sortie.cast} joined={sortie.attendees} />
      ) : (
        <OutingPeople sortie={sortie} />
      )}
      {isKnown ? (
        <JoinControls
          invite={invite}
          isSignedIn={isSignedIn}
          standing={standing}
          token={sortie.shareToken}
        />
      ) : (
        <StudioLoading />
      )}
      {plan && standing === "owner" && !isOver ? (
        <InvitePeople
          guests={plan.guests}
          id={sortie.id}
          token={sortie.shareToken}
        />
      ) : null}
    </Panel>
  );
}
