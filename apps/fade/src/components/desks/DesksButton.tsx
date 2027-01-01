import { StudioIconButton } from "@shikanime-studio/design";
import { LayoutDashboard } from "lucide-react";
import { useAllDesks } from "../../hooks/desks/useAllDesks";
import { useKeyTip } from "../../hooks/shortcuts/useKeyTip";
import { useWords } from "../../i18n/messages";
import { KeyAttribute } from "../../lib/pointing/marks";

/** Leads to all workspaces, and from there to where it says. */
export function DesksButton({ onPress }: { onPress?: () => void }) {
  const t = useWords();
  const tip = useKeyTip();
  const showAll = useAllDesks();
  return (
    <StudioIconButton
      {...{ [KeyAttribute]: "workspaces" }}
      icon={<LayoutDashboard />}
      label={t("workspaces")}
      tooltip={tip("nextLayout", t("workspaces"))}
      size="sm"
      variant="ghost"
      onClick={onPress ?? showAll}
    />
  );
}
