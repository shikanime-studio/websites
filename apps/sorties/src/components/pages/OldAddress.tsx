import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useAtomRefresh, useAtomSuspense } from "@effect/atom-react";
import { PageShell, StudioPageLoading } from "@shikanime-studio/design";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { Part } from "@shikanime-studio/foundation/loading/part";
import { Navigate } from "@tanstack/react-router";
import { isFailure } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { sortiesAtom } from "../../lib/atoms";
import { BoardFailed } from "../board/BoardFailed";
import { SignInButton } from "../sign-in/SignInButton";
import { NotFound } from "./NotFound";

/** Leads from the number of a sortie to its page, for who is on it. */
export function OldAddress({ id }: { id: string }) {
  const user = useStudioUser();
  const t = useWords();
  if (user === undefined) return <StudioPageLoading />;
  if (user === null) {
    return (
      <PageShell>
        <EmptyState
          actions={<SignInButton callbackURL={`/sorties/${id}`} size="md" />}
          headingLevel={1}
          title={t("detail.signInToView")}
        />
      </PageShell>
    );
  }
  return (
    <Part waiting={<StudioPageLoading />}>
      <Lead id={id} />
    </Part>
  );
}

function Lead({ id }: { id: string }) {
  const retry = useAtomRefresh(sortiesAtom);
  const result = useAtomSuspense(sortiesAtom, { includeFailure: true });
  if (isFailure(result)) {
    return (
      <PageShell>
        <BoardFailed
          cause={result.cause}
          isReading={result.waiting}
          onRetry={retry}
        />
      </PageShell>
    );
  }
  const sortie = result.value.find((each) => each.id === id);
  return sortie ? (
    <Navigate
      params={{ token: sortie.shareToken }}
      replace
      search={{}}
      to="/s/$token"
    />
  ) : (
    <NotFound />
  );
}
