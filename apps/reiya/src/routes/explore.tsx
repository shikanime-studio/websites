import { Button } from "@astryxdesign/core/Button";
import { PageShell, StudioPageHeader } from "@shikanime-studio/design";
import { createFileRoute, Link } from "@tanstack/react-router";
import { getOrElse } from "effect/reactivity/AsyncResult";
import {
  ExploreArtists,
  ExploreCharacters,
  ExploreConventions,
  ExploreFeatured,
  ExploreSectionExpend,
  ExploreSectionHead,
  ExploreSectionTitle,
  ExploreShowcase,
} from "../components/items/Explore";
import { Gallery, GalleryItems } from "../components/items/Gallery";
import { Hero } from "../components/items/Hero";
import { SearchField } from "../components/SearchField";
import { useArtistName } from "../hooks/useArtistName";
import { useCardResult } from "../hooks/useCardResult";
import { useCategoryName } from "../hooks/useCategoryName";
import { useWords } from "../i18n/messages";
import {
  artistsAtom,
  charactersAtom,
  eventsAtom,
  merchsAtom,
  showcasesAtom,
} from "../rpc/client";

interface CategoryRow {
  id: number;
  name: string;
  icon: string | null;
}

const rpcFetch = async <T,>(tag: string): Promise<T> => {
  if (import.meta.env.SSR) {
    const { getCategoriesRows, getSessionUserFor } =
      await import("../rpc/handlers");
    const headers = new Headers();
    const value =
      tag === "getCategories"
        ? await getCategoriesRows()
        : await getSessionUserFor(headers);
    return value as T;
  }
  const res = await fetch("/rpc", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify([{ _tag: "Request", id: 1, tag, payload: undefined }]),
  });
  const batch: unknown = await res.json();
  const exit = (batch as Array<{ exit?: { value?: unknown } }>)[0]?.exit;
  return exit?.value as T;
};

export const Route = createFileRoute("/explore")({
  validateSearch: (search: {
    open?: unknown;
    q?: unknown;
  }): { open?: string; q?: string } => {
    // A search for a number comes back from the address as one.
    const q =
      typeof search.q === "string" || typeof search.q === "number"
        ? String(search.q).trim()
        : "";
    return {
      ...(typeof search.open === "string" ? { open: search.open } : {}),
      ...(q.length > 0 ? { q } : {}),
    };
  },
  // The categories are the same whatever is searched or opened.
  shouldReload: ({ cause }) => cause !== "stay",
  loader: () => rpcFetch<Array<CategoryRow>>("getCategories"),
  component: ExplorePage,
});

const MATCHES = (haystack: Array<string>, needle: string) =>
  haystack.some((value) => value.toLowerCase().includes(needle));

function SearchResults({ query }: { query: string }) {
  const t = useWords();
  const artistName = useArtistName();
  const needle = query.toLowerCase();
  const merchs = getOrElse(
    useCardResult(merchsAtom, t("search.failed")),
    () => [],
  );
  const artists = getOrElse(
    useCardResult(artistsAtom, t("search.failed")),
    () => [],
  );
  const events = getOrElse(
    useCardResult(eventsAtom, t("search.failed")),
    () => [],
  );
  const characters = getOrElse(
    useCardResult(charactersAtom, t("search.failed")),
    () => [],
  );
  const showcases = getOrElse(
    useCardResult(showcasesAtom, t("search.failed")),
    () => [],
  );

  const seen = new Set<string>();
  const results = [
    ...merchs,
    ...showcases,
    ...artists,
    ...characters,
    ...events,
  ]
    .filter((card) => MATCHES([card.title, artistName(card.artist)], needle))
    .filter((card) => {
      const key = String(card.id);
      if (seen.has(key)) return false;
      seen.add(key);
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
        lede={t("search.count", { count: results.length })}
        title={t("search.title", { query })}
      />

      <Gallery>
        <GalleryItems items={results} onSelect={() => {}} />
      </Gallery>
    </PageShell>
  );
}

function ExplorePage() {
  const t = useWords();
  const categoryName = useCategoryName();
  const categories = Route.useLoaderData();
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
