import type { Card } from "../../rpc/contract";
import { useWords } from "../../i18n/messages";

/** Says so when orders are open. */
export function CardStatus({ status }: Pick<Card, "status">) {
  const t = useWords();
  if (status !== "OPEN") return null;

  return (
    <div className="studio-label bg-body text-primary absolute top-3 left-3 z-20 flex items-center gap-1.5 px-2 py-1">
      <span className="studio-led" />
      {t("card.open")}
    </div>
  );
}
