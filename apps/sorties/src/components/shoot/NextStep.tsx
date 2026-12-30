import type { SortieDetail } from "../../lib/types";
import { useWords } from "../../i18n/messages";
import { Panel } from "../pages/Panel";
import { AcceptRequest } from "./AcceptRequest";

/** A request waits for its photographer, and everyone else for the answer. */
export function NextStep({ sortie }: { sortie: SortieDetail }) {
  const t = useWords();
  return (
    <Panel label={t("detail.nextStep")}>
      {sortie.isPhotographer ? (
        <AcceptRequest id={sortie.id} />
      ) : (
        <p className="text-secondary text-sm">
          {t("status.waitForPhotographer")}
        </p>
      )}
    </Panel>
  );
}
