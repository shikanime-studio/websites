import type { Panel } from "../../lib/workspace/panel-atoms";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { Ellipsis } from "lucide-react";
import { usePanelActions } from "../../hooks/workspace/usePanelActions";
import { useWords } from "../../i18n/messages";

/** What dragging does, for fingers and the keyboard. */
export function PanelMenu({ panel, title }: { panel: Panel; title: string }) {
  const t = useWords();
  const actions = usePanelActions(panel);
  return (
    <MoreMenu
      alignment="end"
      icon={<Ellipsis className="h-3.5 w-3.5" />}
      label={t("panel.more", { panel: title })}
      size="sm"
      items={actions.map(({ id, label, run }) => ({ id, label, onClick: run }))}
    />
  );
}
