import type { Kind } from "../../lib/kinds";
import { StudioTabs } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { kindAtoms } from "../../lib/kind-atoms";
import { KINDS } from "../../lib/kinds";
import { Gallery } from "../gallery/Gallery";

export function Following({
  tab = "merchs",
  onTab,
}: {
  tab?: Kind | undefined;
  onTab: (tab: Kind) => void;
}) {
  const t = useWords();
  return (
    <StudioTabs
      defaultTab="merchs"
      onSelect={onTab}
      selected={tab}
      tabs={KINDS.map((value) => ({
        value,
        label: t(`kind.${value}`),
        content: <Gallery atom={kindAtoms[value]} />,
      }))}
    />
  );
}
