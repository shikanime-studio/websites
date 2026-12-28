import { PageShell, StudioPageHeader } from "@shikanime-studio/design";
import { Link } from "@tanstack/react-router";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { useArtistName } from "../../hooks/useArtistName";
import { useCardResult } from "../../hooks/useCardResult";
import { useWords } from "../../i18n/messages";
import { searchCards } from "../../lib/search";
import {
  artistsAtom,
  charactersAtom,
  eventsAtom,
  merchsAtom,
  showcasesAtom,
} from "../../rpc/client";
import { GalleryLoading } from "../cards/CardsLoading";
import { GalleryColumns } from "../gallery/GalleryColumns";
import { OpenableCards } from "../gallery/OpenableCards";
import { SearchField } from "./SearchField";

/** Every kind of card that a search finds, over one gallery. */
export function SearchResults({ query }: { query: string }) {
  const t = useWords();
  const artistName = useArtistName();
  const failed = t("search.failed");
  const kinds = [
    useCardResult(merchsAtom, failed),
    useCardResult(showcasesAtom, failed),
    useCardResult(artistsAtom, failed),
    useCardResult(charactersAtom, failed),
    useCardResult(eventsAtom, failed),
  ];
  const isSearching = kinds.some(isInitial);
  const results = searchCards(
    kinds.flatMap((kind) => getOrElse(kind, () => [])),
    query,
    artistName,
  );

  return (
    <PageShell>
      <div className="lg:hidden">
        <SearchField />
      </div>
      <StudioPageHeader
        actions={
          <Link
            className="text-accent text-sm font-semibold hover:underline"
            search={{}}
            to="/explore"
          >
            {t("search.clear")}
          </Link>
        }
        kicker={t("search.kicker")}
        // None is only true once every kind has answered.
        lede={isSearching ? null : t("search.count", { count: results.length })}
        title={t("search.title", { query })}
      />

      <GalleryColumns>
        {isSearching && results.length === 0 ? (
          <GalleryLoading />
        ) : (
          <OpenableCards cards={results} />
        )}
      </GalleryColumns>
    </PageShell>
  );
}
