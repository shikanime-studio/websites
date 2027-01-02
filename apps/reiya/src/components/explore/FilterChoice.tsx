import type { Choice } from "../../lib/merch-filter";
import { Selector } from "@astryxdesign/core/Selector";

/** Nothing is chosen. No id is empty. */
const ANY = "";

/** One of several things to look for, or any of them. */
export function FilterChoice({
  any,
  choices,
  chosen,
  label,
  onChoose,
}: {
  /** What it says while nothing is chosen. */
  any: string;
  choices: readonly Choice[];
  chosen: string | undefined;
  label: string;
  onChoose: (value: string | null) => void;
}) {
  return (
    <div className="w-max max-w-72 min-w-44 shrink-0">
      <Selector
        isDisabled={choices.length === 0}
        isLabelHidden
        label={label}
        onChange={(value) => onChoose(value === ANY ? null : value)}
        options={[{ value: ANY, label: any }, ...choices]}
        value={chosen ?? ANY}
        width="100%"
      />
    </div>
  );
}
