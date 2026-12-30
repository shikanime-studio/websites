import { PageShell, StudioContentLoading } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { publicHome } from "@shikanime-studio/foundation/public-page";
import { readSubject } from "@shikanime-studio/sdk/subjects";
import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { FromRequest } from "../components/board/FromRequest";
import { FromSubject } from "../components/board/FromSubject";
import { YourSorties } from "../components/board/YourSorties";
import { LandingPage } from "../components/landing/LandingPage";
import { NewSortie } from "../components/start/NewSortie";
import { wordIn } from "../i18n/messages";
import { SITE } from "../lib/config";
import { isSignedIn } from "../lib/signed-in";
import { readBoardSearch, readRequest } from "../lib/sortie/board";
import { getPublicProfile } from "../rpc/client";

const APP_NAME = "Sorties";

export const Route = createFileRoute("/")({
  validateSearch: readBoardSearch,
  // What was refused in an address is still in `search`.
  loaderDeps: ({ search }) => ({ handle: readRequest(search).for }),
  loader: async ({ deps: { handle } }) => {
    const [wasSignedIn, profile] = await Promise.all([
      isSignedIn(),
      handle === undefined ? null : getPublicProfile(handle),
    ]);
    return { wasSignedIn, profile };
  },
  // A filter does not change who is asking.
  shouldReload: ({ cause }) => cause !== "stay",
  head: ({ match }) => {
    // Who is asked for a shoot is not for a search engine.
    if (match.loaderDeps.handle !== undefined) return {};
    const language = currentLanguage();
    return publicHome({
      site: SITE,
      name: APP_NAME,
      title: wordIn(language, "app.title"),
      description: wordIn(language, "app.description"),
      language,
    });
  },
  component: HomePage,
});

function HomePage() {
  const { wasSignedIn, profile } = Route.useLoaderData();
  // Signing out changes the session without loading the page again.
  const user = useStudioUser();
  const search = Route.useSearch();
  const request = readRequest(search);
  const subject = readSubject(search.about);
  const isSignedInNow = user === undefined ? wasSignedIn : user !== null;
  if (!isSignedInNow) return <LandingPage />;
  return (
    <PageShell>
      {subject ? <FromSubject subject={subject} /> : null}
      {request.kind || request.for ? (
        <FromRequest profile={profile} request={request} />
      ) : null}
      <NewSortie />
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
