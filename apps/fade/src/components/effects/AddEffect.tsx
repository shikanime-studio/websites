import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { useAtomSet } from "@effect/atom-react";
import { effectExamples, MostSource } from "@shikanime-studio/effects";
import { useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useRef } from "react";
import { useWords } from "../../i18n/messages";
import { effectActionAtom } from "../../lib/effects/write-effects";

/** Bytes of a text that is still read, at most four for each character. */
const MostRead = 4 * MostSource + 4;

/** Adds an effect from a file, or from an example to start from. */
export function AddEffect() {
  const t = useWords();
  const navigate = useNavigate();
  const dispatch = useAtomSet(effectActionAtom);
  const pickerRef = useRef<HTMLInputElement>(null);
  const add = (source: string) => dispatch({ _tag: "add", source });

  return (
    <>
      <DropdownMenu
        button={{
          label: t("effects.add"),
          icon: <Plus className="h-4 w-4" />,
          ...{ size: "sm", variant: "secondary" },
        }}
        items={[
          {
            label: t("plugins.look"),
            onClick: () =>
              void navigate({
                to: "/modules",
                search: { workspace: "effects", tags: ["new"] },
              }),
          },
          {
            label: t("effects.fromFile"),
            onClick: () => pickerRef.current?.click(),
          },
          {
            label: t("effects.example.halftone"),
            onClick: () => add(effectExamples.halftone),
          },
          {
            label: t("effects.example.colorSplit"),
            onClick: () => add(effectExamples.colorSplit),
          },
          {
            label: t("effects.example.melt"),
            onClick: () => add(effectExamples.melt),
          },
        ]}
      />
      <input
        ref={pickerRef}
        accept=".ts,.txt"
        aria-label={t("effects.fromFile")}
        hidden
        multiple
        type="file"
        onChange={({ target }) => {
          const files = [...(target.files ?? [])];
          // The same file can be picked again.
          target.value = "";
          for (const file of files) {
            void file.slice(0, MostRead).text().then(add);
          }
        }}
      />
    </>
  );
}
