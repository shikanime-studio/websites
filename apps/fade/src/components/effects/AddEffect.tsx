import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { useAtomSet } from "@effect/atom-react";
import { useFilePicker } from "@shikanime-studio/design";
import { effectExamples, MostSource } from "@shikanime-studio/effects";
import { useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { effectActionAtom } from "../../lib/effects/write-effects";

/** Bytes of a text that is still read, at most four for each character. */
const MostRead = 4 * MostSource + 4;

const Examples = ["halftone", "colorSplit", "melt"] as const;

/** Adds an effect from a file, or from an example to start from. */
export function AddEffect() {
  const t = useWords();
  const navigate = useNavigate();
  const dispatch = useAtomSet(effectActionAtom);
  const add = (source: string) => dispatch({ _tag: "add", source });
  const { field, pick } = useFilePicker({
    accept: ".ts,.txt",
    label: t("effects.fromFile"),
    onPick: (files) => {
      for (const file of files) {
        void file.slice(0, MostRead).text().then(add);
      }
    },
  });
  const look = () =>
    void navigate({
      to: "/modules",
      search: { workspace: "effects", tags: ["new"] },
    });

  return (
    <>
      <DropdownMenu
        button={{
          label: t("effects.add"),
          icon: <Plus className="h-4 w-4" />,
          ...{ size: "sm", variant: "secondary" },
        }}
        items={[
          { label: t("plugins.look"), onClick: look },
          { label: t("effects.fromFile"), onClick: pick },
          ...Examples.map((example) => ({
            label: t(`effects.example.${example}`),
            onClick: () => add(effectExamples[example]),
          })),
        ]}
      />
      {field}
    </>
  );
}
