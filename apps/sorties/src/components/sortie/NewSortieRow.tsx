import type { NewSortie } from "../../lib/changes";
import { useLocale } from "@astryxdesign/core/i18n";
import { WaitingNote } from "@shikanime-studio/foundation/waiting-note";
import { useWords } from "../../i18n/messages";
import { formatShootDate } from "../../lib/format";
import { outbox } from "../../lib/outbox";

/** A sortie that is not sent yet, and so has no page to open. */
export function NewSortieRow({ sortie }: { sortie: NewSortie }) {
  const t = useWords();
  const lang = useLocale();
  return (
    <div className="flex flex-col gap-3 py-4">
      <div className="flex items-center justify-between gap-4">
        <span className="flex min-w-0 flex-col gap-1">
          <span className="truncate font-semibold">{sortie.title}</span>
          <span className="text-secondary truncate text-sm">
            {[t(`kind.${sortie.kind}`), sortie.locationName]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </span>
        <span className="text-secondary shrink-0 font-mono text-xs">
          {sortie.startsLocal
            ? formatShootDate(sortie.startsLocal, lang)
            : t(sortie.window ? "home.lookingForDate" : "home.dateTbd")}
        </span>
      </div>
      <WaitingNote
        isAbout={(change) =>
          change._tag === "createSortie" &&
          change.shareToken === sortie.shareToken
        }
        outbox={outbox}
      />
    </div>
  );
}
