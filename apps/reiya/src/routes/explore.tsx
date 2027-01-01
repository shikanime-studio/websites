import { Button } from "@astryxdesign/core/Button";
import { PageShell } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { useViewInAddress } from "@shikanime-studio/design/router";
import * as Address from "@shikanime-studio/foundation/address";
import { publicPage } from "@shikanime-studio/foundation/public-page";
import { useKeep } from "@shikanime-studio/foundation/use-keep";
import { createFileRoute } from "@tanstack/react-router";
import { Schema } from "effect";
import { Plus } from "lucide-react";
import { ExploreTabs } from "../components/explore/ExploreTabs";
import { SearchField } from "../components/search/SearchField";
import { SearchResults } from "../components/search/SearchResults";
import { useWords, wordIn } from "../i18n/messages";
import { SITE } from "../lib/config";
import { KINDS } from "../lib/kinds";
import { getCategories, categories as kept } from "../rpc/client";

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
      /** What merch is looked for: see `MerchFilter`. */
      category: Address.orNothing(Address.text),
      convention: Address.orNothing(Address.text),
      series: Address.orNothing(Address.text),
      stock: Address.orNothing(Schema.Literal("available")),
      /** The kind that is shown. */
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
  const [, show] = useViewInAddress("type");

  if (q) {
    return <SearchResults query={q} />;
  }

  return (
    <PageShell>
      <h1 className="sr-only">{t("hero.title")}</h1>
      <div className="flex flex-wrap items-center gap-3">
        <div className="max-w-xl min-w-60 flex-1">
          <SearchField />
        </div>
        <Button
          href="/your-merch"
          icon={<Plus aria-hidden className="h-4 w-4" />}
          label={t("own.start")}
          variant="secondary"
        />
      </div>
      <ExploreTabs categories={categories} kind={type} onKind={show} />
    </PageShell>
  );
}
