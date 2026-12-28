import type { SortieDetail } from "../../lib/types";
import { useWords } from "../../i18n/messages";
import { Panel } from "../pages/Panel";
import { StatusControls } from "../sortie/StatusControls";

/** What the photographer does next. The others wait for it. */
export function NextStep({ sortie }: { sortie: SortieDetail }) {
  const t = useWords();
  return sortie.isPhotographer ? (
    <StatusControls
      id={sortie.id}
      isDated={sortie.shootingDate !== null}
      kind="shoot"
      status={sortie.status}
    />
  ) : (
    <Panel label={t("detail.nextStep")}>
      <p className="text-secondary text-sm">
        {t("status.waitForPhotographer")}
      </p>
    </Panel>
  );
}
