import { readSubject } from "@shikanime-studio/app/access/subjects";
import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { PageShell, StudioContentLoading } from "@shikanime-studio/design";
import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { FromSubject } from "../components/board/FromSubject";
import { YourSorties } from "../components/board/YourSorties";
import { LandingPage } from "../components/landing/LandingPage";
import { QuickSortie } from "../components/sortie/QuickSortie";
import { isSignedIn } from "../lib/signed-in";
import { readBoardSearch } from "../lib/sortie/board";

export const Route = createFileRoute("/")({
  validateSearch: readBoardSearch,
  // A filter does not change who is asking.
  shouldReload: ({ cause }) => cause !== "stay",
  loader: () => isSignedIn(),
  component: HomePage,
});

function HomePage() {
  const wasSignedIn = Route.useLoaderData();
  // Signing out changes the session without loading the page again.
  const user = useStudioUser();
  const { about } = Route.useSearch();
  const subject = readSubject(about);
  const isSignedInNow = user === undefined ? wasSignedIn : user !== null;
  if (!isSignedInNow) return <LandingPage />;
  return (
    <PageShell>
      {subject ? <FromSubject subject={subject} /> : null}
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
  );
}
