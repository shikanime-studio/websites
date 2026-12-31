import type { NewSortie } from "../../lib/changes";
import type { SortieList } from "../../lib/types";
import { useTypedText } from "@shikanime-studio/design";
import { useBoardSearch } from "../../hooks/useBoardSearch";
import { useWords } from "../../i18n/messages";
import { PAGE_POLICY } from "../../lib/config";
import { findSorties, needsSearch } from "../../lib/sortie/board";
import { SortieRow } from "../sortie/SortieRow";
import { BoardFilters } from "./BoardFilters";
import { NothingFound } from "./NothingFound";
import { WaitingSorties } from "./WaitingSorties";

/** The list, with a search once there are too many to look over. */
export function SortieBoard({
  sorties,
  waiting,
}: {
  sorties: SortieList;
  waiting: readonly NewSortie[];
}) {
  const t = useWords();
  const { search, narrow, clear } = useBoardSearch();
  const [query, setQuery] = useTypedText(search.q ?? "", (text) => {
    narrow({ q: text || undefined });
  });
  const shown = findSorties(sorties, { q: query, status: search.status });
  return (
    <section className="flex flex-col gap-4">
      <h2 className="studio-label">{t("start.list")}</h2>
      {needsSearch(sorties, search, PAGE_POLICY) ? (
        <BoardFilters
          onQuery={setQuery}
          onStatus={(status) => {
            narrow({ status });
          }}
          query={query}
          sorties={sorties}
          status={search.status}
        />
      ) : null}
      {shown.length === 0 && sorties.length > 0 ? (
        <NothingFound
          onClear={() => {
            // The address may not have what was typed last yet.
            setQuery("");
            clear();
          }}
        />
      ) : (
        <ul className="border-border flex flex-col border-t">
          <WaitingSorties sorties={waiting} />
          {shown.map((sortie) => (
            <li className="border-border border-b" key={sortie.id}>
              <SortieRow sortie={sortie} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
