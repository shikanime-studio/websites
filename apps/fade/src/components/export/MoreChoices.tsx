import { Collapsible } from "@astryxdesign/core/Collapsible";
import { useWords } from "../../i18n/messages";
import { RareChoices } from "./RareChoices";

/** What most exports go without, folded under the rest on a phone. */
export function MoreChoices() {
  const t = useWords();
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
        <RareChoices />
      </div>
    </Collapsible>
  );
}
