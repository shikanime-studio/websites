import type { Part } from "../../lib/workspace/grid";
import { SelectableCard } from "@astryxdesign/core/SelectableCard";
import { Text } from "@astryxdesign/core/Text";
import { LayoutDrawing } from "./LayoutDrawing";

/** A layout to choose: how it looks, and what it is for. */
export function LayoutCard({
  name,
  hint,
  grid,
  isUsed,
  onChoose,
}: {
  name: string;
  hint?: string;
  grid: Part;
  isUsed: boolean;
  onChoose: () => void;
}) {
  return (
    <SelectableCard
      height="100%"
      isSelected={isUsed}
      label={name}
      padding={2}
      onChange={onChoose}
    >
      <div className="flex flex-col gap-1">
        <LayoutDrawing grid={grid} />
        <span className="truncate" title={name}>
          <Text type="label">{name}</Text>
        </span>
        {hint && <Text type="supporting">{hint}</Text>}
      </div>
    </SelectableCard>
  );
}
