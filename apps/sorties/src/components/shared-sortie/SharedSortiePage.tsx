import type { SharedSortie } from "../../lib/types";
import { WaitingNote } from "@shikanime-studio/app/waiting-note";
import { PageShell } from "@shikanime-studio/design";
import { useAsOfNow } from "../../hooks/useMoment";
import { usePlan } from "../../hooks/usePlan";
import { useWords } from "../../i18n/messages";
import { isAboutSortie } from "../../lib/changes";
import { outbox } from "../../lib/outbox";
import { SortiePath } from "../navigation/SortiePath";
import { SharedHeader } from "./SharedHeader";
import { SharedParts } from "./SharedParts";

/** The page behind the link of a sortie, for whoever has it. */
export function SharedSortiePage({
  sortie: read,
  invite,
}: {
  sortie: SharedSortie;
  invite: string | undefined;
}) {
  const t = useWords();
  const { plan, isKnown } = usePlan(read.shareToken);
  // Choosing the date in the planner changes the plan before this sortie.
  const sortie = useAsOfNow({
    ...read,
    startsLocal: plan?.startsLocal ?? read.startsLocal,
  });
  return (
    <>
      <SortiePath current={sortie.title} />
      <PageShell>
        <SharedHeader
          isOnIt={(plan?.viewer ?? "visitor") !== "visitor"}
          sortie={sortie}
        />
        <WaitingNote
          isAbout={(change) => isAboutSortie(change, sortie)}
          outbox={outbox}
        />
        <SharedParts
          invite={invite}
          isKnown={isKnown}
          plan={plan}
          sortie={sortie}
        />
        <p className="studio-label">{t("sortie.privateNote")}</p>
      </PageShell>
    </>
  );
}
