import type { Plan, SharedSortie } from "../../lib/types";
import { StudioKicker } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { authorsOf } from "../../lib/sortie/sharing";
import { StatusBadge } from "../sortie/StatusBadge";
import { SharedActions } from "./SharedActions";
import { SharedFacts } from "./SharedFacts";

/** What the sortie is and who it is from. Who runs it can set the place. */
export function SharedHeader({
  sortie,
  plan,
}: {
  sortie: SharedSortie;
  plan: Plan | null;
}) {
  const t = useWords();
  const { key, names } = authorsOf(sortie);
  return (
    <header className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StudioKicker>{t(`kind.${sortie.kind}`)}</StudioKicker>
        <StatusBadge kind={sortie.kind} status={sortie.status} />
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="studio-title">{sortie.title}</h1>
        <p className="text-secondary">{t(key, names)}</p>
      </div>
      <SharedFacts sortie={sortie} />
      <SharedActions plan={plan} sortie={sortie} />
    </header>
  );
}
