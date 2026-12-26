import type { SortieKind, SortieStatus } from "../lib/sortie";
import { useTranslator } from "@astryxdesign/core/i18n";
import { isFinal, statusKey } from "../lib/sortie";

/** Where a sortie stands. Its light is on until there is nothing left to do. */
export function StatusBadge({
  kind,
  status,
}: {
  kind: SortieKind;
  status: SortieStatus;
}) {
  const t = useTranslator();
  const isOver = isFinal(kind, status);
  return (
    <span className="studio-label inline-flex items-center gap-2">
      <span className={isOver ? "studio-led studio-led--off" : "studio-led"} />
      {t(statusKey(kind, status))}
    </span>
  );
}
