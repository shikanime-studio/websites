import type { Category } from "@shikanime-studio/reiya-sdk/contract";
import { Button } from "@astryxdesign/core/Button";
import { useCategoryName } from "../../hooks/useCategoryName";
import { useWords } from "../../i18n/messages";

interface CategoriesProps {
  categories: ReadonlyArray<(typeof Category)["Type"]>;
}

export function Categories({ categories }: CategoriesProps) {
  const t = useWords();
  const categoryName = useCategoryName();
  return (
    <div className="scrollbar-hide flex w-full gap-3 overflow-x-auto">
      {categories.map(({ id, icon, name }) => (
        <div key={id}>
          <Button
            icon={
              icon ? (
                <span className="text-base leading-none">{icon}</span>
              ) : undefined
            }
            label={categoryName(name)}
            variant="secondary"
          />
        </div>
      ))}
      <div>
        <Button label={t("explore.categories")} variant="secondary" />
      </div>
    </div>
  );
}
