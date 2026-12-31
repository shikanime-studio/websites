import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { useAtomSet } from "@effect/atom-react";
import { useFilePicker } from "@shikanime-studio/design";
import { effectExamples, MostSource } from "@shikanime-studio/effects";
import { useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { usePictureEffect } from "../../hooks/effects/usePictureEffect";
import { useWords } from "../../i18n/messages";
import { effectActionAtom } from "../../lib/effects/write-effects";
import { soughtAtom } from "../../lib/workspace/sought-atoms";
import { shownToolAtom } from "../../lib/workspace/workspace-atoms";
import { PictureFailed } from "./PictureFailed";

/** Bytes of a text that is still read, at most four for each character. */
const MostRead = 4 * MostSource + 4;

const Examples = ["halftone", "colorSplit", "melt"] as const;

/** An effect of a picture on the open photo, with its slider in reach. */
function useOnPhoto() {
  const showTool = useAtomSet(shownToolAtom);
  const seek = useAtomSet(soughtAtom);
  return usePictureEffect({
    isOnPhoto: true,
    onAdded: ({ id: tool }) => {
      showTool({ workspace: "effects", tool });
      seek({ tool, param: "strength" });
    },
  });
}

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
  const fromPicture = useOnPhoto();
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
          isLoading: fromPicture.isMaking,
          icon: <Plus className="h-4 w-4" />,
          ...{ size: "sm", variant: "secondary" },
        }}
        items={[
          { label: t("plugins.look"), onClick: look },
          { label: t("pictureEffect.from"), onClick: fromPicture.pick },
          { label: t("effects.fromFile"), onClick: pick },
          ...Examples.map((example) => ({
            label: t(`effects.example.${example}`),
            onClick: () => add(effectExamples[example]),
          })),
        ]}
      />
      {fromPicture.hasFailed && <PictureFailed />}
      {field}
    </>
  );
}
