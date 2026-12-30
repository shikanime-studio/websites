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

/** Every kind of card that a search finds, over one gallery. */
export function SearchResults({ query }: { query: string }) {
  const t = useWords();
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
  const isSearching = answers.some(isInitial);
  // Nobody knows what is missing, so nothing is counted.
  const missing = answers
    .filter(isFailure)
    .find((answer) => Option.isNone(value(answer)));
  const results = searchCards(
    kinds.flatMap((kind) => getOrElse(kind, () => [])),
    query,
    artistName,
    getOrElse(byServer, () => []),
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
        lede={
          isSearching || missing
            ? null
            : t("search.count", { count: results.length })
        }
        title={t("search.title", { query })}
      />

      {missing && <FailureText cause={missing.cause} own={nothingOwn} />}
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
