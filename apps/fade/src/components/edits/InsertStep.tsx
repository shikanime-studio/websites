import type { Slot } from "../../lib/edits/graph-layout";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { Plus } from "lucide-react";
import { memo } from "react";
import { AddMenuStyle, useAddOptions } from "../../hooks/edits/useStepOptions";
import { useWords } from "../../i18n/messages";

/** As wide as fits between two steps, with room for another beside it. */
const Size = 16;

/**
 * A plus on a wire, which puts a step or a split there. It shows while a mouse
 * is over the graph, or once the keyboard is on it. A finger has the same in
 * the menu of a step.
 */
export const InsertStep = memo(
  ({ after, x, y }: Pick<Slot, "after" | "x" | "y">) => {
    const t = useWords();
    const options = useAddOptions(after);
    return (
      <div
        data-graph-insert={after}
        className="absolute z-10 flex opacity-0 transition-opacity focus-within:opacity-100 group-hover/graph:opacity-100 [@media(hover:none)]:hidden"
        style={{
          ...{ left: x - Size / 2, top: y - Size / 2 },
          ...{ width: Size, height: Size },
        }}
      >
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
      </div>
    );
  },
);
