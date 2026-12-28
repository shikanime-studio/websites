import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { useEditWords } from "../../i18n/edit-words";
import { useWords } from "../../i18n/messages";
import { activeEditsAtom, selectedNodeAtom } from "../../lib/edits/edits-atoms";
import { toolIcon } from "../../lib/icons";
import { CollapsibleSection } from "../controls/CollapsibleSection";
import { LayerControls } from "./LayerControls";
import { SplitControls } from "./SplitControls";

/** How the step chosen in the graph goes into the photo, whatever it changes. */
export function StepSection() {
  const t = useWords();
  const { step } = useEditWords();
  const active = useAtomValue(activeEditsAtom);
  const node = useAtomValue(selectedNodeAtom);
  if (!active) return null;

  return (
    <CollapsibleSection
      title={t("step.title", {
        name: "steps" in node ? t("step.emptyBranch") : step(node.name),
      })}
      id="sidebarSectionCollapsedStep"
      icon={toolIcon("step")}
    >
      <div className="flex flex-col gap-3 max-md:portrait:gap-4">
        {"steps" in node ? (
          <Text type="supporting">{t("step.emptyHint")}</Text>
        ) : "branches" in node ? (
          <SplitControls split={node} />
        ) : (
          <LayerControls layer={node} />
        )}
      </div>
    </CollapsibleSection>
  );
}
