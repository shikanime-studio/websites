import type { Split } from "../../lib/edits/edit-graph";
import { Button } from "@astryxdesign/core/Button";
import { Selector } from "@astryxdesign/core/Selector";
import { useAtomSet } from "@effect/atom-react";
import { BlendModes } from "@shikanime-studio/images";
import { GitBranchPlus } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { OpacitySlider } from "./OpacitySlider";

/** How the branches of a split come together. */
export function SplitControls({ split }: { split: Split }) {
  const t = useWords();
  const dispatch = useAtomSet(editActionAtom);
  const { id, blend, opacity } = split;
  return (
    <>
      <Selector
        label={t("step.blend")}
        size="sm"
        options={BlendModes.map((value) => ({
          value,
          label: t(`blend.${value}`),
          description: t(`blend.${value}.hint`),
        }))}
        value={blend}
        onChange={(value) => {
          const mode = BlendModes.find((one) => one === value);
          if (mode)
            dispatch({ _tag: "patchSplit", id, patch: { blend: mode } });
        }}
      />
      <OpacitySlider
        value={opacity}
        onChange={(value) =>
          dispatch({ _tag: "patchSplit", id, patch: { opacity: value } })
        }
      />
      <Button
        icon={<GitBranchPlus className="h-4 w-4" />}
        label={t("step.addBranch")}
        size="sm"
        variant="secondary"
        onClick={() => dispatch({ _tag: "addBranch", split: id })}
      />
    </>
  );
}
