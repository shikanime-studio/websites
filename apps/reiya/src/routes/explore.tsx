import { useKeep } from "@shikanime-studio/app/use-keep";
import { PageShell } from "@shikanime-studio/design";
import { createFileRoute } from "@tanstack/react-router";
import { CardRow } from "../components/explore/CardRow";
import { Categories } from "../components/explore/Categories";
import { ExploreEvents } from "../components/explore/ExploreEvents";
import { ExploreSection } from "../components/explore/ExploreSection";
import { ExploreShowcase } from "../components/explore/ExploreShowcase";
import { Hero } from "../components/explore/Hero";
import { SearchField } from "../components/search/SearchField";
import { SearchResults } from "../components/search/SearchResults";
import { useWords } from "../i18n/messages";
import {
  artistsAtom,
  charactersAtom,
  getCategories,
  categories as kept,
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

function ExplorePage() {
  const t = useWords();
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
      <Categories categories={categories} />

      <ExploreSection
        title={t("explore.trending")}
        href="/explore?type=merchs"
      >
        <CardRow atom={showcasesAtom} />
      </ExploreSection>
      <ExploreSection title={t("explore.artists")} href="/explore?type=artists">
        <CardRow atom={artistsAtom} />
      </ExploreSection>
      <ExploreSection
        title={t("explore.characters")}
        href="/explore?type=characters"
      >
        <CardRow atom={charactersAtom} />
      </ExploreSection>

      <ExploreEvents />
      <ExploreShowcase />
    </PageShell>
  );
}
