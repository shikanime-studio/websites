import type { NewSortie } from "../../lib/changes";
import type { SortieList } from "../../lib/types";
import { useTypedText } from "@shikanime-studio/design";
import { StudioLongList } from "@shikanime-studio/design/list";
import { useBoardSearch } from "../../hooks/useBoardSearch";
import { useWords } from "../../i18n/messages";
import { PAGE_POLICY } from "../../lib/config";
import { findSorties, needsSearch } from "../../lib/sortie/board";
import { SortieRow } from "../sortie/SortieRow";
import { BoardFilters } from "./BoardFilters";
import { NothingFound } from "./NothingFound";
import { WaitingSorties } from "./WaitingSorties";

function Rows({
  shown,
  waiting,
}: {
  shown: SortieList;
  waiting: readonly NewSortie[];
}) {
  const t = useWords();
  return (
    <div className="border-border border-t">
      <WaitingSorties sorties={waiting} />
      <StudioLongList
        aria-label={t("start.list")}
        className="flex flex-col"
        items={shown}
        keyOf={({ id }) => id}
      >
        {(sortie, place) => (
          <li {...place} className="border-border border-b">
            <SortieRow sortie={sortie} />
          </li>
        )}
      </StudioLongList>
    </div>
  );
}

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
        <Rows shown={shown} waiting={waiting} />
      )}
    </section>
  );
}
