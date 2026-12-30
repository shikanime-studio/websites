import type { SortieRequest } from "../hooks/useRequestFromAddress";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { HandleSchema } from "@shikanime-studio/app/access/handle";
import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { PageShell } from "@shikanime-studio/design";
import { createFileRoute, useLocation } from "@tanstack/react-router";
import { Option, Schema } from "effect";
import { SortiePath } from "../components/navigation/SortiePath";
import { NewSortieForm } from "../components/new-sortie/NewSortieForm";
import { SignInButton } from "../components/sign-in/SignInButton";
import { useRequestFromAddress } from "../hooks/useRequestFromAddress";
import { useWords } from "../i18n/messages";
import { isSortieKind } from "../lib/sortie/sortie";
import { getPublicProfile } from "../rpc/client";

/** The router reads a handle of digits alone as a number. */
const handleIn = (given: unknown): { for?: string } =>
  Option.match(Schema.decodeUnknownOption(HandleSchema)(String(given ?? "")), {
    onNone: () => ({}),
    onSome: (handle) => ({ for: handle }),
  });

export const Route = createFileRoute("/new")({
  validateSearch: (search: {
    kind?: unknown;
    for?: unknown;
  }): SortieRequest => ({
    ...(isSortieKind(search.kind) ? { kind: search.kind } : {}),
    ...handleIn(search.for),
  }),
  loaderDeps: ({ search }) => ({ handle: search.for }),
  loader: ({ deps: { handle } }) =>
    handle === undefined ? null : getPublicProfile(handle),
  component: NewSortiePage,
});

function NewSortiePage() {
  return useStudioUser() === null ? <SignInFirst /> : <PlanSortie />;
}

function SignInFirst() {
  const t = useWords();
  const here = useLocation({ select: ({ href }) => href });
  return (
    <PageShell>
      <EmptyState
        actions={<SignInButton callbackURL={here} size="md" />}
        headingLevel={1}
        title={t("form.signIn")}
      />
    </PageShell>
  );
}

function PlanSortie() {
  const t = useWords();
  useRequestFromAddress(Route.useSearch(), Route.useLoaderData());
  return (
    <>
      <SortiePath current={t("form.title")} />
      <PageShell>
        <header className="flex flex-col gap-3">
          <h1 className="studio-title">{t("form.title")}</h1>
          <p className="text-secondary studio-measure">{t("form.intro")}</p>
        </header>
        <NewSortieForm />
      </PageShell>
    </>
  );
}
