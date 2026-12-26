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
} from "../components/Explore";
import { Gallery, GalleryItems } from "../components/Gallery";
import { Hero } from "../components/Hero";
import { SearchField } from "../components/SearchField";
import { useCardResult } from "../hooks/useCardResult";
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
  const needle = query.toLowerCase();
  const merchs = getOrElse(
    useCardResult(merchsAtom, "Failed to search"),
    () => [],
  );
  const artists = getOrElse(
    useCardResult(artistsAtom, "Failed to search"),
    () => [],
  );
  const events = getOrElse(
    useCardResult(eventsAtom, "Failed to search"),
    () => [],
  );
  const characters = getOrElse(
    useCardResult(charactersAtom, "Failed to search"),
    () => [],
  );
  const showcases = getOrElse(
    useCardResult(showcasesAtom, "Failed to search"),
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
    .filter((card) => MATCHES([card.title, card.artist.name], needle))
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
            Clear search
          </Link>
        }
        kicker="Search"
        lede={
          results.length === 0
            ? "Nothing matched."
            : `${String(results.length)} ${results.length === 1 ? "match" : "matches"} across merch, artists, characters and conventions.`
        }
        title={`Results for “${query}”`}
      />

      <Gallery>
        <GalleryItems items={results} onSelect={() => {}} />
      </Gallery>
    </PageShell>
  );
}

function ExplorePage() {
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
              label={cat.name}
              variant="secondary"
            />
          </div>
        ))}
        <div>
          <Button label="All categories →" variant="secondary" />
        </div>
      </div>

      <ExploreFeatured>
        <ExploreSectionHead>
          <ExploreSectionTitle>Discover Trending Merch</ExploreSectionTitle>
          <ExploreSectionExpend href="/explore?type=merchs">
            {" "}
            View all{" "}
          </ExploreSectionExpend>
        </ExploreSectionHead>
      </ExploreFeatured>

      <ExploreArtists>
        <ExploreSectionHead>
          <ExploreSectionTitle>Featured Artists & Circles</ExploreSectionTitle>
          <ExploreSectionExpend href="/explore?type=artists">
            {" "}
            View all{" "}
          </ExploreSectionExpend>
        </ExploreSectionHead>
      </ExploreArtists>

      <ExploreCharacters>
        <ExploreSectionHead>
          <ExploreSectionTitle>Popular Characters</ExploreSectionTitle>
          <ExploreSectionExpend href="/explore?type=characters">
            {" "}
            View all{" "}
          </ExploreSectionExpend>
        </ExploreSectionHead>
      </ExploreCharacters>

      <ExploreConventions />

      <ExploreShowcase />
    </PageShell>
  );
}
