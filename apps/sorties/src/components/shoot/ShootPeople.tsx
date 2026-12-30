import type { SortieDetail } from "../../lib/types";
import { StudioPanel } from "@shikanime-studio/design";
import { Users } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { CallSheet } from "../cast/CallSheet";
import { EditShoot } from "./EditShoot";
import { GuestNames } from "./GuestNames";

/** The call sheet and the guests. Who runs the shoot can change them. */
export function ShootPeople({ sortie }: { sortie: SortieDetail }) {
  const t = useWords();
  return (
    <StudioPanel icon={<Users />} label={t("people.cast")}>
      <CallSheet cast={sortie.cast} joined={sortie.attendees} />
      {sortie.isOwner ? <EditShoot sortie={sortie} /> : null}
      <GuestNames guests={sortie.guests} />
    </StudioPanel>
  );
}
