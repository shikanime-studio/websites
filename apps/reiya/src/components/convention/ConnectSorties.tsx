import { Allow } from "@shikanime-studio/foundation/access/allow";
import { useWords } from "../../i18n/messages";
import { sortiesPermission } from "../../lib/sorties-permission";

/** Asks to let Reiya see someone's sorties, over the page they are on. */
export function ConnectSorties({ onAllowed }: { onAllowed: () => void }) {
  const t = useWords();
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-secondary text-sm">{t("sorties.connectHint")}</p>
      <Allow onAllowed={onAllowed} permission={sortiesPermission} />
    </div>
  );
}
