import type { SortieDetail } from "../../lib/types";
import { useWords } from "../../i18n/messages";
import { parseInvitees } from "../../lib/sortie/sharing";
import { CallSheet } from "../cast/CallSheet";
import { Panel } from "../pages/Panel";
import { EditShoot } from "./EditShoot";
import { GuestNames } from "./GuestNames";

/** The call sheet and the guests. Who runs the shoot can change them. */
export function ShootPeople({ sortie }: { sortie: SortieDetail }) {
  const t = useWords();
  return (
    <Panel label={t("people.cast")}>
      <CallSheet
        cast={sortie.cast}
        joined={sortie.attendees.map((attendee) => attendee.name)}
      />
      {sortie.isOwner ? <EditShoot sortie={sortie} /> : null}
      <GuestNames guests={parseInvitees(sortie.invitees)} />
    </Panel>
  );
}
