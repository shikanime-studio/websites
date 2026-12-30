import { EmptyState } from "@astryxdesign/core/EmptyState";
import { PageShell, StudioPageLoading } from "@shikanime-studio/design";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { Suspense } from "react";
import { useWords } from "../../i18n/messages";
import { SortiePath } from "../navigation/SortiePath";
import { SignInButton } from "../sign-in/SignInButton";
import { LoadedShoot } from "./LoadedShoot";

/** A shoot, for the people who are on it. */
export function ShootPage({ id }: { id: string }) {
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
    <Suspense
      fallback={
        <>
          <SortiePath />
          <StudioPageLoading />
        </>
      }
    >
      <LoadedShoot id={id} />
    </Suspense>
  );
}
