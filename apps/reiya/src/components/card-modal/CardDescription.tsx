import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import { useWords } from "../../i18n/messages";

/** Holds the place of what the artist writes about the piece. */
const SAMPLE =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.";

/** What the artist says about it, beside what others do. */
export function CardDescription({ reviewCount }: Pick<Card, "reviewCount">) {
  const t = useWords();
  return (
    <>
      <div className="border-b border-border">
        <div className="flex gap-6">
          <button
            type="button"
            className="border-b-2 border-accent-bg pb-3 text-sm font-semibold"
          >
            {t("card.description")}
          </button>
          <button
            type="button"
            className="border-b-2 border-transparent pb-3 text-sm font-medium text-secondary hover:text-secondary"
          >
            {t("card.reviews", { count: reviewCount })}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-4 text-sm leading-relaxed text-secondary">
        <p lang="la">{SAMPLE}</p>
        <ul className="flex list-disc flex-col gap-1 pl-4">
          <li>{t("card.quality")}</li>
          <li>{t("card.colour")}</li>
          <li>{t("card.addOn")}</li>
        </ul>
      </div>
    </>
  );
}
