import type { Plan, SharedSortie } from "../../lib/types";
import { StudioLoading, StudioPanel } from "@shikanime-studio/design";
import { MailOpen } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { JoinControls } from "../sortie/JoinControls";

/** Who invites a guest, and the one thing asked of them: to say yes. */
export function Invitation({
  sortie,
  invite,
  isKnown,
  isSignedIn,
  standing,
}: {
  sortie: SharedSortie;
  invite: string | undefined;
  /** Whether it is known yet who looks at the page. */
  isKnown: boolean;
  isSignedIn: boolean;
  standing: Plan["viewer"];
}) {
  const t = useWords();
  if (!isKnown) return <StudioLoading />;
  return (
    <StudioPanel
      icon={<MailOpen />}
      label={
        // The link of a shoot may come from its client as well.
        sortie.kind === "outing"
          ? t("join.by", { name: sortie.photographerName })
          : t("join.byNobody")
      }
    >
      <JoinControls
        invite={invite}
        isOver={false}
        isSignedIn={isSignedIn}
        sortie={sortie}
        standing={standing}
      />
    </StudioPanel>
  );
}
