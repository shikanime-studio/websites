import { Button } from "@astryxdesign/core/Button";
import { useKeep } from "@shikanime-studio/app/use-keep";
import { PageShell, StudioPageHeader } from "@shikanime-studio/design";
import { createFileRoute, Link } from "@tanstack/react-router";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { GalleryLoading } from "../components/cards/CardsLoading";
import {
  ExploreArtists,
  ExploreCharacters,
  ExploreConventions,
  ExploreFeatured,
  ExploreSectionExpend,
  ExploreSectionHead,
  ExploreSectionTitle,
  ExploreShowcase,
} from "../components/explore/Explore";
import { Hero } from "../components/explore/Hero";
import { OpenableItems } from "../components/gallery/Gallery";
import { GalleryColumns } from "../components/gallery/GalleryColumns";
import { SearchField } from "../components/search/SearchField";
import { useArtistName } from "../hooks/useArtistName";
import { useCardResult } from "../hooks/useCardResult";
import { useCategoryName } from "../hooks/useCategoryName";
import { useWords } from "../i18n/messages";
import {
  artistsAtom,
  charactersAtom,
  eventsAtom,
  getCategories,
  categories as kept,
  merchsAtom,
  showcasesAtom,
} from "../rpc/client";

export const Route = createFileRoute("/explore")({
  // What is wrong is named too: the router keeps whatever is left out.
  validateSearch: (search: {
    open?: unknown;
    q?: unknown;
  }): { open?: string | undefined; q?: string | undefined } => {
    // A search for a number comes back from the address as one.
    const q = ["string", "number", "boolean"].includes(typeof search.q)
      ? String(search.q).trim()
      : "";
    return {
      open: typeof search.open === "string" ? search.open : undefined,
      q: q === "" ? undefined : q,
    };
  },
  // The categories are the same whatever is searched or opened.
  shouldReload: ({ cause }) => cause !== "stay",
  loader: getCategories,
  component: ExplorePage,
});

const MATCHES = (haystack: Array<string>, needle: string) =>
  haystack.some((value) => value.toLowerCase().includes(needle));

function SearchResults({ query }: { query: string }) {
  const t = useWords();
  const artistName = useArtistName();
  const needle = query.toLowerCase();
  const failed = t("search.failed");
  const kinds = [
    useCardResult(merchsAtom, failed),
    useCardResult(showcasesAtom, failed),
    useCardResult(artistsAtom, failed),
    useCardResult(charactersAtom, failed),
    useCardResult(eventsAtom, failed),
  ];
  const isSearching = kinds.some(isInitial);

  // An item can also be in the showcase. Ids are only told apart by kind.
  const seen = new Set<string>();
  const results = kinds
    .flatMap((kind) => [...getOrElse(kind, () => [])])
    .filter((card) => MATCHES([card.title, artistName(card.artist)], needle))
    .filter((card) => {
      if (seen.has(card.href)) return false;
      seen.add(card.href);
      return true;
    });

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
          <OpenableItems items={results} />
        )}
      </GalleryColumns>
    </PageShell>
  );
}

function ExplorePage() {
  const t = useWords();
  const categoryName = useCategoryName();
  const categories = Route.useLoaderData();
  useKeep(kept, categories);
  const { q } = Route.useSearch();

  if (q) {
    return <SearchResults query={q} />;
  }

  return (
    <PageShell>
      <div className="lg:hidden">
        <SearchField />
      </div>
      <Hero />

      <div className="scrollbar-hide flex w-full gap-3 overflow-x-auto">
        {categories.map((cat) => (
          <div key={cat.id}>
            <Button
              icon={
                cat.icon ? (
                  <span className="text-base leading-none">{cat.icon}</span>
                ) : undefined
              }
              label={categoryName(cat.name)}
              variant="secondary"
            />
          </div>
        ))}
        <div>
          <Button label={t("explore.categories")} variant="secondary" />
        </div>
      </div>

      <ExploreFeatured>
        <ExploreSectionHead>
          <ExploreSectionTitle>{t("explore.trending")}</ExploreSectionTitle>
          <ExploreSectionExpend href="/explore?type=merchs">
            {t("viewAll")}
          </ExploreSectionExpend>
        </ExploreSectionHead>
      </ExploreFeatured>

      <ExploreArtists>
        <ExploreSectionHead>
          <ExploreSectionTitle>{t("explore.artists")}</ExploreSectionTitle>
          <ExploreSectionExpend href="/explore?type=artists">
            {t("viewAll")}
          </ExploreSectionExpend>
        </ExploreSectionHead>
      </ExploreArtists>

      <ExploreCharacters>
        <ExploreSectionHead>
          <ExploreSectionTitle>{t("explore.characters")}</ExploreSectionTitle>
          <ExploreSectionExpend href="/explore?type=characters">
            {t("viewAll")}
          </ExploreSectionExpend>
        </ExploreSectionHead>
      </ExploreCharacters>

      <ExploreConventions />

      <ExploreShowcase />
    </PageShell>
  );
}
