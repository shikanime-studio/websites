import type { ReactNode } from "react";
import type { PlacedNode } from "../../lib/edits/graph-layout";
import { useAtomSet } from "@effect/atom-react";
import { StudioContextMenu } from "@shikanime-studio/design";
import { NodeAttribute } from "../../hooks/edits/useGraphDrag";
import { useStepOptions } from "../../hooks/edits/useStepOptions";
import { useWords } from "../../i18n/messages";
import { editActionAtom } from "../../lib/edits/edits-atoms";

interface StepMenuProps {
  nodes: readonly PlacedNode[];
  children: ReactNode;
}

/** A right click on a step chooses it, and offers what can be done with it. */
export function StepMenu({ nodes, children }: StepMenuProps) {
  const t = useWords();
  const dispatch = useAtomSet(editActionAtom);
  const options = useStepOptions();
  const aim = (pressed: Element) => {
    const id = pressed
      .closest(`[${NodeAttribute}]`)
      ?.getAttribute(NodeAttribute);
    const node = nodes.find((one) => one.id === id);
    if (!node || node.kind === "photo") return false;
    dispatch({ _tag: "select", id: node.id });
    return true;
  };
  return (
    <StudioContextMenu
      isFilling
      label={t("graph.change")}
      items={options}
      aim={aim}
      // It carries the step.
      finger="ignored"
    >
      {children}
    </StudioContextMenu>
  );
}
