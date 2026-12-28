import type { SharedLocation } from "../../lib/sortie/live";
import { useLocale } from "@astryxdesign/core/i18n";
import { useWords } from "../../i18n/messages";
import { formatRelative } from "../../lib/format";

/** Each person who shares where they are, and a map that opens there. */
export function LocationList({
  locations,
}: {
  locations: readonly SharedLocation[];
}) {
  const t = useWords();
  const lang = useLocale();
  if (locations.length === 0) {
    return <p className="text-secondary text-sm">{t("live.none")}</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {locations.map((item) => (
        <li
          className="flex items-center justify-between gap-3 text-sm"
          key={item.name}
        >
          <span className="min-w-0 truncate">
            {item.name}
            <span className="text-secondary">
              {" · "}
              {formatRelative(item.updatedAt, lang)}
            </span>
          </span>
          <a
            className="text-accent underline"
            href={`https://www.google.com/maps?q=${item.lat},${item.lng}`}
            rel="noopener noreferrer"
            target="_blank"
          >
            {t("live.map")}
          </a>
        </li>
      ))}
    </ul>
  );
}
