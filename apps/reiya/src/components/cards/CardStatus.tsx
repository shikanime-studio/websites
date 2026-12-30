import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import { StudioStatus } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";

/** Says so when orders are open. */
export function CardStatus({ status }: Pick<Card, "status">) {
  const t = useWords();
  if (status !== "OPEN") return null;

  return (
    <div className="bg-body text-primary absolute top-3 left-3 z-20 px-2 py-1">
      <StudioStatus>{t("card.open")}</StudioStatus>
    </div>
  );
}
