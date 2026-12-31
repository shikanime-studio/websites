import type { ReactNode } from "react";
import type { PlacedNode } from "../../lib/edits/graph-layout";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioContextMenu } from "@shikanime-studio/design";
import { Image } from "lucide-react";
import { NodeAttribute } from "../../hooks/edits/useGraphDrag";
import { useStepOptions } from "../../hooks/edits/useStepOptions";
import { useIsSmall } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { editActionAtom, shownUpToAtom } from "../../lib/edits/edits-atoms";
import { chosenStepAtom } from "../../lib/edits/step-atoms";

interface StepMenuProps {
  nodes: readonly PlacedNode[];
  children: ReactNode;
}

/**
 * A right click on a step chooses it, and offers what can be done with it. So
 * does a finger that stays on it and lifts there.
 */
export function StepMenu({ nodes, children }: StepMenuProps) {
  const t = useWords();
  const dispatch = useAtomSet(editActionAtom);
  const isSmall = useIsSmall();
  const { id, name } = useAtomValue(chosenStepAtom);
  const showUpTo = useAtomSet(shownUpToAtom);
  // A mouse that rests on its picture shows it too.
  const looks =
    isSmall && name !== null
      ? [
          {
            ...{ label: t("step.lookUpTo"), icon: Image },
            run: () => showUpTo(id),
          },
        ]
      : [];
  const options = useStepOptions(looks);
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
      // It carries the step, and opens this only where it lifts.
      finger="ignored"
    >
      {children}
    </StudioContextMenu>
  );
}
