import { PageShell } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import * as Address from "@shikanime-studio/foundation/address";
import { publicPage } from "@shikanime-studio/foundation/public-page";
import { useKeep } from "@shikanime-studio/foundation/use-keep";
import { createFileRoute } from "@tanstack/react-router";
import { Schema } from "effect";
import { AllOfKind } from "../components/explore/AllOfKind";
import { CardRow } from "../components/explore/CardRow";
import { Categories } from "../components/explore/Categories";
import { ExploreEvents } from "../components/explore/ExploreEvents";
import { ExploreSection } from "../components/explore/ExploreSection";
import { ExploreShowcase } from "../components/explore/ExploreShowcase";
import { Hero } from "../components/explore/Hero";
import { SearchField } from "../components/search/SearchField";
import { SearchResults } from "../components/search/SearchResults";
import { useWords, wordIn } from "../i18n/messages";
import { SITE } from "../lib/config";
import { KINDS } from "../lib/kinds";
import {
  artistsAtom,
  charactersAtom,
  getCategories,
  categories as kept,
  showcasesAtom,
} from "../rpc/client";

/** A search for spaces is none. */
const Words = Address.text.pipe(
  Schema.decodeTo(Schema.Trim),
  Schema.check(Schema.isNonEmpty()),
);

export const Route = createFileRoute("/explore")({
  validateSearch: Schema.toStandardSchemaV1(
    Schema.Struct({
      open: Address.orNothing(Address.text),
      /** What is searched for. */
      q: Address.orNothing(Words),
      /** The kind that is shown whole. */
      type: Address.orNothing(Schema.Literals(KINDS)),
    }),
  ),
  // The categories are the same whatever is searched or opened.
  shouldReload: ({ cause }) => cause !== "stay",
  loader: getCategories,
  // The results of a search, or one kind, are no page of their own for a search engine.
  head: ({ match }) => {
    if (match.search.q || match.search.type) return {};
    const language = currentLanguage();
    return publicPage({
      site: SITE,
      path: "/explore",
      name: "Reiya",
      language,
      title: `${wordIn(language, "nav.explore")} — Reiya`,
      description: wordIn(language, "hero.title"),
    });
  },
  component: ExplorePage,
});

function ExplorePage() {
  const t = useWords();
  const categories = Route.useLoaderData();
  useKeep(kept, categories);
  const { q, type } = Route.useSearch();

  if (q) {
    return <SearchResults query={q} />;
  }
  if (type) return <AllOfKind kind={type} />;

  return (
    <PageShell>
      <div className="lg:hidden">
        <SearchField />
      </div>
      <Hero />
      <Categories categories={categories} />

      <ExploreSection title={t("explore.trending")} kind="merchs">
        <CardRow atom={showcasesAtom} />
      </ExploreSection>
      <ExploreSection title={t("explore.artists")} kind="artists">
        <CardRow atom={artistsAtom} />
      </ExploreSection>
      <ExploreSection title={t("explore.characters")} kind="characters">
        <CardRow atom={charactersAtom} />
      </ExploreSection>

      <ExploreEvents />
      <ExploreShowcase />
    </PageShell>
  );
}
