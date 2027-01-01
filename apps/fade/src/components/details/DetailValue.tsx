import type { DetailField } from "../../lib/details/fields";
import { StudioEditableMark } from "@shikanime-studio/design";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { useWords } from "../../i18n/messages";
import { shownText } from "../../lib/details/fields";

interface DetailValueProps {
  field: DetailField;
  label: string;
  text: string;
  onEdit: () => void;
}

/** What is said, as a key that opens its field. */
export function DetailValue({ field, label, text, onEdit }: DetailValueProps) {
  const t = useWords();
  const tag = formattingTag[useLanguage()];
  const shown = shownText(field, text, tag) || t("details.none");
  return (
    <button
      aria-label={`${label}: ${shown}`}
      className={`min-w-0 cursor-text text-left text-sm font-medium wrap-anywhere whitespace-pre-line ${text === "" ? "text-secondary" : ""}`}
      type="button"
      onClick={onEdit}
    >
      <StudioEditableMark>{shown}</StudioEditableMark>
    </button>
  );
}
