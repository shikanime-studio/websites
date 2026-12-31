import type { Sortie } from "../../lib/types";
import { useLocale } from "@astryxdesign/core/i18n";
import { Link } from "@tanstack/react-router";
import { useWords } from "../../i18n/messages";
import { formatSortieDate } from "../../lib/format";

/** One line of the list: what it is, and when. */
export function SortieRow({ sortie }: { sortie: Sortie }) {
  const t = useWords();
  const lang = useLocale();

  return (
    <Link
      className="flex items-center justify-between gap-4 py-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--studio-signal-ink)]"
      params={{ token: sortie.shareToken }}
      search={{}}
      to="/s/$token"
    >
      <span className="flex min-w-0 flex-col gap-1">
        <span className="truncate font-semibold">{sortie.title}</span>
        <span className="text-secondary truncate text-sm">
          {[t(`status.${sortie.status}`), sortie.locationName]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
      <span className="text-secondary shrink-0 font-mono text-xs">
        {sortie.startsLocal
          ? formatSortieDate(sortie.startsLocal, lang)
          : t(sortie.windowStartsOn ? "home.lookingForDate" : "home.dateTbd")}
      </span>
    </Link>
  );
}
