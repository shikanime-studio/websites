import type { Part } from "@shikanime-studio/design/tiles/grid";
import { SelectableCard } from "@astryxdesign/core/SelectableCard";
import { Text } from "@astryxdesign/core/Text";
import { LayoutDrawing } from "./LayoutDrawing";

/** A layout to choose: how it looks, under its name. */
export function LayoutCard({
  name,
  grid,
  isUsed,
  isNamed = true,
  onChoose,
}: {
  name: string;
  grid: Part;
  isUsed: boolean;
  /** Whether its name shows on it, and not somewhere beside it. */
  isNamed?: boolean;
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
        {isNamed && (
          <span className="truncate" title={name}>
            <Text type="label">{name}</Text>
          </span>
        )}
      </div>
    </SelectableCard>
  );
}
