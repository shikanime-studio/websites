import { PageShell, StudioPageHeader } from "@shikanime-studio/design";
import { nothingOwn } from "@shikanime-studio/foundation/failure";
import { FailureText } from "@shikanime-studio/foundation/failure-text";
import { Link } from "@tanstack/react-router";
import { Option } from "effect";
import {
  getOrElse,
  isFailure,
  isInitial,
  value,
} from "effect/reactivity/AsyncResult";
import { useArtistName } from "../../hooks/useArtistName";
import { useCardResult } from "../../hooks/useCardResult";
import { useWords } from "../../i18n/messages";
import { searchCards } from "../../lib/search";
import {
  artistsAtom,
  charactersAtom,
  eventsAtom,
  foundCharactersAtom,
  merchsAtom,
  showcasesAtom,
} from "../../rpc/client";
import { GalleryLoading } from "../cards/CardsLoading";
import { GalleryColumns } from "../gallery/GalleryColumns";
import { OpenableCards } from "../gallery/OpenableCards";
import { SearchField } from "./SearchField";

/** What a search finds among all cards, as far as it is known. */
function useFound(query: string) {
  const artistName = useArtistName();
  const kinds = [
    useCardResult(merchsAtom),
    useCardResult(showcasesAtom),
    useCardResult(artistsAtom),
    useCardResult(charactersAtom),
    useCardResult(eventsAtom),
  ];
  const byServer = useCardResult(foundCharactersAtom(query));
  const answers = [...kinds, byServer];
  const cards = searchCards(
    kinds.flatMap((kind) => getOrElse(kind, () => [])),
    query,
    artistName,
    getOrElse(byServer, () => []),
  );
  return {
    cards,
    isSearching: answers.some(isInitial),
    // Nobody knows what is missing, so nothing is counted.
    missing: answers
      .filter(isFailure)
      .find((answer) => Option.isNone(value(answer))),
  };
}

/** Every kind of card that a search finds, over one gallery. */
export function SearchResults({ query }: { query: string }) {
  const { cards, isSearching, missing } = useFound(query);
  // None is only true once every kind has answered.
  const count = isSearching || missing ? null : cards.length;
  return (
    <PageShell>
      <div className="lg:hidden">
        <SearchField />
      </div>
      <ResultsHeader count={count} query={query} />
      {missing && <FailureText cause={missing.cause} own={nothingOwn} />}
      <GalleryColumns>
        {isSearching && cards.length === 0 ? (
          <GalleryLoading />
        ) : (
          <OpenableCards cards={cards} />
        )}
      </GalleryColumns>
    </PageShell>
  );
}

function ResultsHeader({
  count,
  query,
}: {
  count: number | null;
  query: string;
}) {
  const t = useWords();
  return (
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
      lede={count === null ? null : t("search.count", { count })}
      title={t("search.title", { query })}
    />
  );
}
