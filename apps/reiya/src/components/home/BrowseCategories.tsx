import type { Category as CategorySchema } from "@shikanime-studio/reiya-sdk/contract";
import { Link } from "@tanstack/react-router";
import { useCategoryName } from "../../hooks/useCategoryName";
import { useWords } from "../../i18n/messages";

type Category = Pick<typeof CategorySchema.Type, "icon" | "name">;

/** Shown while the database has no categories yet. */
const Fallback: readonly Category[] = [
  { name: "Stickers", icon: "🏷️" },
  { name: "Prints", icon: "🎨" },
  { name: "Mugs", icon: "☕" },
];

/** The kinds of merch, each leading to where it is found. */
export function BrowseCategories({
  categories,
}: {
  categories: readonly Category[];
}) {
  const t = useWords();
  const categoryName = useCategoryName();
  const shown = categories.length > 0 ? categories : Fallback;
  return (
    <section className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-4">
        <h2 className="studio-label">{t("home.browse")}</h2>
        <Link
          to="/explore"
          className="text-accent flex min-h-10 shrink-0 items-center text-sm font-medium hover:underline"
        >
          {t("home.exploreAll")}
        </Link>
      </div>
      <div className="flex flex-wrap gap-2">
        {shown.map((category) => (
          <Link
            key={category.name}
            to="/explore"
            className="border-border hover:border-primary inline-flex min-h-10 items-center gap-2 border px-3.5 py-2 text-sm transition-colors"
          >
            <span className="text-base leading-none">{category.icon}</span>
            {categoryName(category.name)}
          </Link>
        ))}
      </div>
    </section>
  );
}
