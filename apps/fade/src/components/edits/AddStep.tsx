import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { Plus } from "lucide-react";
import { memo } from "react";
import { AddMenuStyle, useAddOptions } from "../../hooks/edits/useStepOptions";
import { useIsSmall } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";

interface AddStepProps {
  /** What the step follows: the last one, unless it goes in an empty branch. */
  readonly branch?: {
    readonly id: string;
    readonly isSelected: boolean;
    readonly onChoose: () => void;
  };
}

/**
 * The next node of the graph, or of a branch: a place without a step, to put
 * one. The tools change the chosen step, and only this adds another. The graph
 * is drawn anew for each move of a slider, and the long menu in here is not.
 */
export const AddStep = memo(({ branch }: AddStepProps) => {
  const t = useWords();
  const isSquare = useIsSmall() && !branch;
  const options = useAddOptions(branch?.id);
  return (
    <DropdownMenu
      button={{
        label: t(branch ? "step.emptyBranch" : "graph.add"),
        icon: <Plus className={isSquare ? "h-5 w-5" : "h-4 w-4"} />,
        ...{ variant: "ghost", size: "sm", width: "100%" },
        ...(isSquare && { isIconOnly: true, tooltip: t("graph.add") }),
        ...(branch && {
          "aria-pressed": branch.isSelected,
          children: t("graph.add"),
        }),
        className: "no-underline",
        style: { height: "100%" },
      }}
      hasChevron={false}
      placement="above"
      alignment="end"
      {...(branch && { onClick: branch.onChoose })}
      items={options}
      style={AddMenuStyle}
    />
  );
});
