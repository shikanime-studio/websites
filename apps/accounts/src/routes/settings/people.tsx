import { TextInput } from "@astryxdesign/core/TextInput";
import { PageShell, StudioPageHeader } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { pageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import { ClosedPage } from "../../components/pages/ClosedPage";
import { PeopleFound } from "../../components/people/PeopleFound";
import { usePeopleSearch } from "../../hooks/usePeopleSearch";
import { useRole } from "../../hooks/useRole";
import { useWords, wordIn } from "../../i18n/messages";
import { may } from "../../lib/roles";

export const Route = createFileRoute("/settings/people")({
  // Read with the cookies of the browser.
  ssr: "data-only",
  component: PeoplePage,
  head: () => pageHead(wordIn(currentLanguage(), "people.title"), "Accounts"),
});

function PeoplePage() {
  return may(useRole(), "user", "list") ? <People /> : <ClosedPage />;
}

function People() {
  const t = useWords();
  const [search, setSearch] = usePeopleSearch();
  return (
    <PageShell>
      <StudioPageHeader lede={t("people.lead")} title={t("people.title")} />
      <div className="flex max-w-3xl flex-col gap-4">
        <TextInput
          label={t("people.search")}
          value={search}
          onChange={setSearch}
          hasClear
        />
        <PeopleFound search={search.trim()} />
      </div>
    </PageShell>
  );
}
