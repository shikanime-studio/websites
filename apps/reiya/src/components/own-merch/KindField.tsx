import type { Category } from "@shikanime-studio/reiya-sdk/contract";
import { Selector } from "@astryxdesign/core/Selector";
import { useCategoryName } from "../../hooks/useCategoryName";
import { useWords } from "../../i18n/messages";

/** What kind of merch a piece is. */
export function KindField({
  categories,
  onChange,
  value,
}: {
  categories: readonly (typeof Category)["Type"][];
  onChange: (id: string | null) => void;
  value: string | null;
}) {
  const t = useWords();
  const categoryName = useCategoryName();
  return (
    <Selector
      hasClear
      isOptional
      label={t("own.kind")}
      onChange={onChange}
      options={categories.map(({ id, name }) => ({
        value: id,
        label: categoryName(name),
      }))}
      value={value}
      width="100%"
    />
  );
}
