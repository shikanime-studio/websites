import type { ReactNode } from "react";
import type { Sortie } from "../../lib/types";
import { useLocale } from "@astryxdesign/core/i18n";
import { Link } from "@tanstack/react-router";
import { useWords } from "../../i18n/messages";
import { formatShootDate } from "../../lib/format";
import { StatusBadge } from "./StatusBadge";

export function SortieCard({ sortie }: { sortie: Sortie }) {
  const t = useWords();
  const lang = useLocale();

  return (
    <SortieLink sortie={sortie}>
      <span className="studio-cell__head">
        <span className="studio-label">{t(`kind.${sortie.kind}`)}</span>
        <StatusBadge kind={sortie.kind} status={sortie.status} />
      </span>
      <span className="line-clamp-2 text-xl leading-tight font-semibold tracking-tight">
        {sortie.title}
      </span>
      <dl className="studio-readout mt-auto pt-4">
        <div>
          <dt>{t("sortie.when")}</dt>
          <dd>
            {sortie.shootingDate
              ? formatShootDate(sortie.shootingDate, lang)
              : sortie.windowStart
                ? t("home.lookingForDate")
                : t("home.dateTbd")}
          </dd>
        </div>
        <div>
          <dt>{t("sortie.where")}</dt>
          <dd className="line-clamp-1">
            {sortie.locationName || t("detail.locationTbd")}
          </dd>
        </div>
        {sortie.characterName ? (
          <div>
            <dt>{t("sortie.character")}</dt>
            <dd className="line-clamp-1">{sortie.characterName}</dd>
          </div>
        ) : null}
      </dl>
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
    "studio-cell focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--studio-signal-ink)]";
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
