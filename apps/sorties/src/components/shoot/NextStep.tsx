import type { SortieDetail } from "../../lib/types";
import { StudioPanel } from "@shikanime-studio/design";
import { ListChecks } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { AcceptRequest } from "./AcceptRequest";

/** A request waits for its photographer, and everyone else for the answer. */
export function NextStep({ sortie }: { sortie: SortieDetail }) {
  const t = useWords();
  return (
    <StudioPanel icon={<ListChecks />} label={t("detail.nextStep")}>
      {sortie.isPhotographer ? (
        <AcceptRequest id={sortie.id} />
      ) : (
        <p className="text-secondary text-sm">
          {t("status.waitForPhotographer")}
        </p>
      )}
    </StudioPanel>
  );
}
