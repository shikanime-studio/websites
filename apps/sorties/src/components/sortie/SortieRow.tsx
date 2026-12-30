import type { ReactNode } from "react";
import type { Sortie } from "../../lib/types";
import { useLocale } from "@astryxdesign/core/i18n";
import { Link } from "@tanstack/react-router";
import { useWords } from "../../i18n/messages";
import { formatShootDate } from "../../lib/format";
import { statusKey } from "../../lib/sortie/sortie";

/** One line of the list: what it is, and when. */
export function SortieRow({ sortie }: { sortie: Sortie }) {
  const t = useWords();
  const lang = useLocale();

  return (
    <SortieLink sortie={sortie}>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="truncate font-semibold">{sortie.title}</span>
        <span className="text-secondary truncate text-sm">
          {[
            t(`kind.${sortie.kind}`),
            t(statusKey(sortie.kind, sortie.status)),
            sortie.locationName,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
      <span className="text-secondary shrink-0 font-mono text-xs">
        {sortie.startsLocal
          ? formatShootDate(sortie.startsLocal, lang)
          : t(sortie.windowStartsOn ? "home.lookingForDate" : "home.dateTbd")}
      </span>
    </SortieLink>
  );
}

/** A shoot has a page to work on it. An outing is all on the shared one. */
function SortieLink({
  sortie,
  children,
}: {
  sortie: Sortie;
  children: ReactNode;
}) {
  const className =
    "flex items-center justify-between gap-4 py-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--studio-signal-ink)]";
  return sortie.kind === "shoot" ? (
    <Link
      className={className}
      params={{ id: String(sortie.id) }}
      to="/sorties/$id"
    >
      {children}
    </Link>
  ) : (
    <Link
      className={className}
      params={{ token: sortie.shareToken }}
      search={{}}
      to="/s/$token"
    >
      {children}
    </Link>
  );
}
