import type { SortieStatus } from "../lib/sortie";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useTranslator } from "@astryxdesign/core/i18n";
import { Selector } from "@astryxdesign/core/Selector";
import { TextInput } from "@astryxdesign/core/TextInput";
import {
  useAtomRefresh,
  useAtomSuspense,
  useAtomValue,
} from "@effect/atom-react";
import { PageShell } from "@shikanime-studio/design";
import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { getOrElse, isFailure } from "effect/reactivity/AsyncResult";
import { Suspense } from "react";
import { Plus } from "../components/icons";
import { LandingPage } from "../components/LandingPage";
import { SortieCard } from "../components/SortieCard";
import { useTypedText } from "../hooks/useTypedText";
import { sessionAtom, sortiesAtom } from "../lib/atoms";
import { getSessionUser } from "../lib/session";
import { SORTIE_STATUSES } from "../lib/sortie";
import { getSession } from "../rpc/client";

/** On the server only the request itself says who is asking. */
const isSignedIn = createIsomorphicFn()
  .server(async () => (await getSessionUser(getRequest())) !== null)
  .client(async () => (await getSession()) !== null);

const STATUSES: ReadonlySet<unknown> = new Set(SORTIE_STATUSES);

interface BoardSearch {
  q?: string;
  status?: SortieStatus;
}

export const Route = createFileRoute("/")({
  validateSearch: (search: {
    q?: unknown;
    status?: unknown;
  }): BoardSearch => ({
    // An address keeps what was typed, so a number comes back as one.
    ...(typeof search.q === "string" || typeof search.q === "number"
      ? { q: String(search.q) }
      : {}),
    ...(STATUSES.has(search.status)
      ? { status: search.status as SortieStatus }
      : {}),
  }),
  // A filter does not change who is asking.
  shouldReload: ({ cause }) => cause !== "stay",
  loader: () => isSignedIn(),
  component: HomePage,
});

function Loading() {
  const t = useTranslator();
  return (
    <div className="studio-shell flex items-center gap-3 py-20">
      <span className="studio-led studio-led--pulse" />
      <span className="studio-label">{t("home.loading")}</span>
    </div>
  );
}

function HomePage() {
  const wasSignedIn = Route.useLoaderData();
  // Signing out changes the session without loading the page again.
  const isSignedInNow = getOrElse(
    useAtomValue(sessionAtom),
    () => wasSignedIn,
  );
  return isSignedInNow ? (
    // The list is read with the cookies of the browser, not on the server.
    <ClientOnly fallback={<Loading />}>
      <Suspense fallback={<Loading />}>
        <Board />
      </Suspense>
    </ClientOnly>
  ) : (
    <LandingPage />
  );
}

function Board() {
  const t = useTranslator();
  const navigate = Route.useNavigate();
  const { q = "", status: filter = "all" } = Route.useSearch();
  const narrow = (patch: {
    [K in keyof BoardSearch]: BoardSearch[K] | undefined;
  }) => {
    void navigate({
      search: ((current: BoardSearch) => ({ ...current, ...patch })) as never,
      replace: true,
      resetScroll: false,
    });
  };
  const [query, setQuery] = useTypedText(q, (text) => {
    narrow({ q: text || undefined });
  });
  const result = useAtomSuspense(sortiesAtom, { includeFailure: true });
  const retry = useAtomRefresh(sortiesAtom);
  if (isFailure(result)) {
    return (
      <PageShell>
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
      </PageShell>
    );
  }
  const sorties = result.value;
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

  return (
    <PageShell>
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div className="flex flex-col gap-2">
          <h1 className="studio-title">{t("home.title")}</h1>
          <p className="text-secondary">{t("home.subtitle")}</p>
        </div>
        <Button
          href="/new"
          icon={<Plus />}
          label={t("nav.newSortie")}
          variant="primary"
        />
      </header>

      {sorties.length === 0 ? (
        <EmptyState
          description={t("home.emptyBody")}
          headingLevel={2}
          title={t("home.emptyTitle")}
        />
      ) : (
        <>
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
                  status:
                    value === "all" ? undefined : (value as SortieStatus),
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
          {shown.length === 0 ? (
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
            <div className="studio-grid">
              {shown.map((sortie) => (
                <SortieCard key={sortie.id} sortie={sortie} />
              ))}
            </div>
          )}
        </>
      )}
    </PageShell>
  );
}
