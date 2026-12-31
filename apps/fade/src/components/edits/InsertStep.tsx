import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { Plus } from "lucide-react";
import { memo } from "react";
import { AddMenuStyle, useAddOptions } from "../../hooks/edits/useStepOptions";
import { useWords } from "../../i18n/messages";

/** As wide as fits between two steps, with room for another beside it. */
const Size = 16;

/**
 * A plus on a wire, which puts a step or a split there. A finger has the same in
 * the menu of a step.
 */
export const InsertStep = memo(({ after }: { after: string }) => {
  const t = useWords();
  const options = useAddOptions(after);
  return (
    <DropdownMenu
      button={{
        label: t("graph.insert"),
        tooltip: t("graph.insert"),
        icon: <Plus className="h-3 w-3" />,
        isIconOnly: true,
        ...{ variant: "secondary", size: "sm" },
        style: {
          ...{ width: Size, height: Size, minWidth: 0, minHeight: 0 },
          padding: 0,
        },
      }}
      hasChevron={false}
      placement="above"
      alignment="end"
      items={options}
      style={AddMenuStyle}
    />
  );
});
