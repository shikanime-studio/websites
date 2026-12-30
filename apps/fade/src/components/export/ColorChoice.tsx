import type { Depth } from "@shikanime-studio/images";
import { Selector } from "@astryxdesign/core/Selector";
import { useAtom } from "@effect/atom-react";
import { choicesFor, colorSpaces } from "@shikanime-studio/images";
import { useWords } from "../../i18n/messages";
import { settledOptionsAtom } from "../../lib/export/export-atoms";
import { exporterOf } from "../../lib/export/exporters";

/** Which colors a file has room for, and how fine the steps between them are. */
export function ColorChoice() {
  const t = useWords();
  const [{ type, range, space, depth }, change] = useAtom(settledOptionsAtom);
  const { spaces, depths } = choicesFor(type, range);
  const onlyOne = t("export.onlyOne", { format: exporterOf(type).name });
  const nameOf = (bits: Depth) =>
    bits === 32 ? t("export.float") : t("export.bits", { bits });
  return (
    <div className="grid grid-cols-2 gap-3">
      <Selector
        label={t("export.space")}
        options={spaces.map((id) => ({
          ...{ value: id, label: colorSpaces[id].name },
        }))}
        isDisabled={spaces.length === 1}
        disabledMessage={onlyOne}
        value={space}
        onChange={(value) =>
          change({ space: spaces.find((id) => id === value) })
        }
      />
      <Selector
        label={t("export.depth")}
        options={[...depths]
          .sort((a, b) => a - b)
          .map((bits) => ({ value: String(bits), label: nameOf(bits) }))}
        isDisabled={depths.length === 1}
        disabledMessage={onlyOne}
        value={String(depth)}
        onChange={(value) =>
          change({ depth: depths.find((bits) => String(bits) === value) })
        }
      />
    </div>
  );
}
