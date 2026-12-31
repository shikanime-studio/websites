import type { SortieStatus } from "../../lib/sortie/sortie";
import { StudioStatus } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";

/** Whether a sortie has a date. Its light is on until it is over. */
export function StatusBadge({ status }: { status: SortieStatus }) {
  const t = useWords();
  return (
    <StudioStatus light={status === "over" ? "off" : "on"}>
      {t(`status.${status}`)}
    </StudioStatus>
  );
}
