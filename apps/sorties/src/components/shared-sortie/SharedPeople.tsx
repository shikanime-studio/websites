import type { Plan, SharedSortie } from "../../lib/types";
import { StudioLoading } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { CallSheet } from "../cast/CallSheet";
import { Panel } from "../pages/Panel";
import { JoinControls } from "../sortie/JoinControls";
import { OutingPeople } from "./OutingPeople";

/** Who goes, and how to be one of them. */
export function SharedPeople({
  sortie,
  invite,
  standing,
  isKnown,
  isSignedIn,
}: {
  sortie: SharedSortie;
  invite: string | undefined;
  /** Who they are to this sortie. */
  standing: Plan["viewer"];
  /** Whether that is known yet. */
  isKnown: boolean;
  isSignedIn: boolean;
}) {
  const t = useWords();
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
    </Panel>
  );
}
