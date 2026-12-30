import { Collapsible } from "@astryxdesign/core/Collapsible";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Selector } from "@astryxdesign/core/Selector";
import { useAtom } from "@effect/atom-react";
import {
  MostResolution,
  NotesSchema,
  SharpeningSchema,
} from "@shikanime-studio/images";
import { useWords } from "../../i18n/messages";
import { settledOptionsAtom } from "../../lib/export/export-atoms";
import { NameChoice } from "./NameChoice";

/** What most exports go without. */
export function MoreChoices() {
  const t = useWords();
  const [{ resolution, sharpening, notes }, change] =
    useAtom(settledOptionsAtom);
  return (
    <Collapsible
      defaultIsOpen={false}
      trigger={
        <span className="flex items-center pointer-coarse:min-h-10">
          {t("export.more")}
        </span>
      }
    >
      <div className="flex flex-col gap-4 pt-3">
        <NameChoice />
        <div className="grid grid-cols-2 gap-3">
          <Selector
            label={t("export.sharpening")}
            options={SharpeningSchema.literals.map((value) => ({
              ...{ value, label: t(`export.sharpening.${value}`) },
            }))}
            value={sharpening}
            onChange={(value) =>
              change({
                sharpening: SharpeningSchema.literals.find(
                  (one) => one === value,
                ),
              })
            }
          />
          <NumberInput
            label={t("export.resolution")}
            isIntegerOnly
            min={1}
            max={MostResolution}
            units={t("export.ppi")}
            value={resolution}
            onChange={(value) => change({ resolution: value })}
          />
        </div>
        <Selector
          label={t("export.notes")}
          options={NotesSchema.literals.map((value) => ({
            ...{ value, label: t(`export.notes.${value}`) },
          }))}
          value={notes}
          onChange={(value) =>
            change({ notes: NotesSchema.literals.find((one) => one === value) })
          }
        />
      </div>
    </Collapsible>
  );
}
