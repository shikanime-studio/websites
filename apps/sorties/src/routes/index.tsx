import type { SortieStatus } from "../lib/sortie/sortie";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Selector } from "@astryxdesign/core/Selector";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtomRefresh, useAtomSuspense } from "@effect/atom-react";
import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { PageShell, StudioContentLoading } from "@shikanime-studio/design";
import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { isFailure } from "effect/reactivity/AsyncResult";
import { Suspense } from "react";
import { LandingPage } from "../components/LandingPage";
import { NewSortieRow } from "../components/sortie/NewSortieRow";
import { QuickSortie } from "../components/sortie/QuickSortie";
import { SortieRow } from "../components/sortie/SortieRow";
import { useConventionFromAddress } from "../hooks/useConventionFromAddress";
import { useTypedText } from "../hooks/useTypedText";
import { useWords } from "../i18n/messages";
import { sortiesAtom } from "../lib/atoms";
import { newSorties, sortiesWith } from "../lib/changes";
import { readSlug } from "../lib/convention/convention";
import { useChanges } from "../lib/outbox";
import { isSignedIn } from "../lib/signed-in";
import { isSortieStatus, SORTIE_STATUSES } from "../lib/sortie/sortie";

/** As many as can be looked over without a search. */
const FEW = 6;

interface BoardSearch {
  /** The convention to plan a sortie to, by its name in Reiya. */
  convention?: string | undefined;
  q?: string | undefined;
  status?: SortieStatus | undefined;
}

export const Route = createFileRoute("/")({
  validateSearch: (search: {
    convention?: unknown;
    q?: unknown;
    status?: unknown;
  }): BoardSearch => ({
    ...(readSlug(search.convention) === null
      ? {}
      : { convention: String(search.convention) }),
    // An address keeps what was typed, so a number comes back as one.
    ...(typeof search.q === "string" || typeof search.q === "number"
      ? { q: String(search.q) }
      : {}),
    ...(isSortieStatus(search.status) ? { status: search.status } : {}),
  }),
  // A filter does not change who is asking.
  shouldReload: ({ cause }) => cause !== "stay",
  loader: () => isSignedIn(),
  component: HomePage,
});

function HomePage() {
  const wasSignedIn = Route.useLoaderData();
  // Signing out changes the session without loading the page again.
  const user = useStudioUser();
  const { convention } = Route.useSearch();
  const isSignedInNow = user === undefined ? wasSignedIn : user !== null;
  return isSignedInNow ? (
    <PageShell>
      {convention ? <FromReiya slug={convention} /> : null}
      <QuickSortie />
      <div className="mx-auto w-full max-w-lg">
        {/* The list is read with the cookies of the browser, not here. */}
        <ClientOnly fallback={<StudioContentLoading />}>
          <Suspense fallback={<StudioContentLoading />}>
            <YourSorties />
          </Suspense>
        </ClientOnly>
      </div>
    </PageShell>
  ) : (
    <LandingPage />
  );
}

/** Asks Reiya for the convention in the address, while the form is there. */
function FromReiya({ slug }: { slug: string }) {
  useConventionFromAddress(slug);
  return null;
}

function YourSorties() {
  const t = useWords();
  const navigate = Route.useNavigate();
  const { q = "", status: filter = "all" } = Route.useSearch();
  const narrow = (patch: BoardSearch) => {
    void navigate({
      search: (current) => ({ ...current, ...patch }),
      replace: true,
      resetScroll: false,
    });
  };
  const [query, setQuery] = useTypedText(q, (text) => {
    narrow({ q: text || undefined });
  });
  const result = useAtomSuspense(sortiesAtom, { includeFailure: true });
  const retry = useAtomRefresh(sortiesAtom);
  const changes = useChanges();
  // Not sent yet, so no search hides them.
  const waiting = newSorties(changes).map((sortie) => (
    <li className="border-border border-b" key={sortie.shareToken}>
      <NewSortieRow sortie={sortie} />
    </li>
  ));
  if (isFailure(result)) {
    return (
      <>
        <ul>{waiting}</ul>
        <Banner
          description={t("home.errorBody")}
          endContent={
            <Button
              label={t("home.retry")}
              onClick={retry}
              size="sm"
              variant="secondary"
            />
          }
          status="error"
          title={t("home.errorTitle")}
        />
      </>
    );
  }
  const sorties = sortiesWith(result.value, changes);
  const words = query.trim().toLowerCase();
  const shown = sorties.filter(
    (sortie) =>
      (filter === "all" || sortie.status === filter) &&
      [sortie.title, sortie.characterName, sortie.locationName].some((text) =>
        text.toLowerCase().includes(words),
      ),
  );
  const count = (status: SortieStatus) =>
    sorties.filter((sortie) => sortie.status === status).length;

  // A search in the address can always be seen and cleared.
  const isSearchable = sorties.length > FEW || q !== "" || filter !== "all";
  if (sorties.length === 0 && waiting.length === 0) return null;

  return (
    <section className="flex flex-col gap-4">
      <h2 className="studio-label">{t("start.list")}</h2>
      {isSearchable ? (
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="sm:w-80">
            <TextInput
              isLabelHidden
              label={t("home.search")}
              onChange={setQuery}
              placeholder={t("home.search")}
              value={query}
            />
          </div>
          <Selector
            isLabelHidden
            label={t("detail.status")}
            onChange={(value) => {
              narrow({
                status: isSortieStatus(value) ? value : undefined,
              });
            }}
            options={[
              {
                label: `${t("home.filterAll")} · ${String(sorties.length)}`,
                value: "all",
              },
              ...SORTIE_STATUSES.map((status) => ({
                label: `${t(`status.${status}`)} · ${String(count(status))}`,
                value: status,
              })),
            ]}
            value={filter}
          />
        </div>
      ) : null}
      {shown.length === 0 && sorties.length > 0 ? (
        <EmptyState
          actions={
            <Button
              label={t("home.clearSearch")}
              onClick={() => {
                void navigate({ search: {}, replace: true });
              }}
              variant="secondary"
            />
          }
          description={t("home.searchEmpty")}
          headingLevel={2}
          title={t("home.noResultsTitle")}
        />
      ) : (
        <ul className="border-border flex flex-col border-t">
          {waiting}
          {shown.map((sortie) => (
            <li className="border-border border-b" key={sortie.id}>
              <SortieRow sortie={sortie} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
