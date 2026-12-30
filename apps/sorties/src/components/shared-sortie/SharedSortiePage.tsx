import type { SharedSortie } from "../../lib/types";
import { WaitingNote } from "@shikanime-studio/app/waiting-note";
import { PageShell } from "@shikanime-studio/design";
import { usePlan } from "../../hooks/usePlan";
import { useWords } from "../../i18n/messages";
import { isAboutSortie } from "../../lib/changes";
import { outbox } from "../../lib/outbox";
import { SortiePath } from "../navigation/SortiePath";
import { SharedHeader } from "./SharedHeader";
import { SharedParts } from "./SharedParts";

/** The page behind the link of a sortie, for whoever has it. */
export function SharedSortiePage({
  sortie,
  invite,
}: {
  sortie: SharedSortie;
  invite: string | undefined;
}) {
  const t = useWords();
  const { plan, isKnown } = usePlan(sortie.shareToken);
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
