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
import { Suspense, useState } from "react";
import { Plus } from "../components/icons";
import { LandingPage } from "../components/LandingPage";
import { SortieCard } from "../components/SortieCard";
import { sessionAtom, sortiesAtom } from "../lib/atoms";
import { getSessionUser } from "../lib/session";
import { SORTIE_STATUSES } from "../lib/sortie";
import { getSession } from "../rpc/client";

/** On the server only the request itself says who is asking. */
const isSignedIn = createIsomorphicFn()
  .server(async () => (await getSessionUser(getRequest())) !== null)
  .client(async () => (await getSession()) !== null);

export const Route = createFileRoute("/")({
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

type Filter = "all" | SortieStatus;

function Board() {
  const t = useTranslator();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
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
                setFilter(value as Filter);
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
                    setQuery("");
                    setFilter("all");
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
