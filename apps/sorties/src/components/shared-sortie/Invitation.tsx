import type { Plan, SharedSortie } from "../../lib/types";
import { StudioPanel } from "@shikanime-studio/design";
import { MailOpen } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { JoinControls } from "../sortie/JoinControls";

/** Who invites a guest, and the one thing asked of them: to say yes. */
export function Invitation({
  sortie,
  isSignedIn,
  standing,
}: {
  sortie: SharedSortie;
  isSignedIn: boolean;
  standing: Plan["viewer"];
}) {
  const t = useWords();
  return (
    <StudioPanel
      icon={<MailOpen />}
      label={t("join.by", { name: sortie.organiserName })}
    >
      <JoinControls
        isOver={false}
        isSignedIn={isSignedIn}
        sortie={sortie}
        standing={standing}
      />
    </StudioPanel>
  );
}
