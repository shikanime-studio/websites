import type { Category } from "@shikanime-studio/reiya-sdk/contract";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { useScrollRow } from "@shikanime-studio/design";
import { useCategoryName } from "../../hooks/useCategoryName";
import { useWords } from "../../i18n/messages";

/** The kinds of merch, of which one or all are shown. */
export function CategoryChoice({
  categories,
  chosen,
  onChoose,
}: {
  categories: readonly (typeof Category)["Type"][];
  chosen: string | undefined;
  onChoose: (id: string | null) => void;
}) {
  const t = useWords();
  const { row } = useScrollRow();
  const categoryName = useCategoryName();
  return (
    <div
      aria-label={t("filter.category")}
      className="scrollbar-hide flex gap-2 overflow-x-auto p-1"
      role="group"
      {...row}
    >
      <ToggleButton
        isPressed={chosen === undefined}
        label={t("filter.all")}
        onPressedChange={() => onChoose(null)}
      />
      {categories.map(({ id, name }) => (
        <ToggleButton
          isPressed={chosen === id}
          key={id}
          label={categoryName(name)}
          onPressedChange={(isPressed) => onChoose(isPressed ? id : null)}
        />
      ))}
    </div>
  );
}
