import type { SortieKind, SortieStatus } from "../../lib/sortie/sortie";
import { StudioStatus } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { isFinal, statusKey } from "../../lib/sortie/sortie";

/** Where a sortie stands. Its light is on until there is nothing left to do. */
export function StatusBadge({
  kind,
  status,
}: {
  kind: SortieKind;
  status: SortieStatus;
}) {
  const t = useWords();
  const isOver = isFinal(kind, status);
  return (
    <StudioStatus light={isOver ? "off" : "on"}>
      {t(statusKey(kind, status))}
    </StudioStatus>
  );
}
