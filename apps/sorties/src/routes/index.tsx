import {
  PageShell,
  StudioContentLoading,
  StudioNotYet,
} from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { Part } from "@shikanime-studio/foundation/loading/part";
import { publicHome } from "@shikanime-studio/foundation/public-page";
import { readSubject } from "@shikanime-studio/sdk/subjects";
import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { FromSubject } from "../components/board/FromSubject";
import { YourSorties } from "../components/board/YourSorties";
import { LandingPage } from "../components/landing/LandingPage";
import { NewSortie } from "../components/start/NewSortie";
import { wordIn } from "../i18n/messages";
import { SITE } from "../lib/config";
import { isSignedIn } from "../lib/signed-in";
import { readBoardSearch } from "../lib/sortie/board";

const APP_NAME = "Sorties";

export const Route = createFileRoute("/")({
  validateSearch: readBoardSearch,
  loader: isSignedIn,
  // A filter does not change who is asking.
  shouldReload: ({ cause }) => cause !== "stay",
  head: () => {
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
  const wasSignedIn = Route.useLoaderData();
  // Signing out changes the session without loading the page again.
  const user = useStudioUser();
  const search = Route.useSearch();
  const subject = readSubject(search.about);
  const isSignedInNow = user === undefined ? wasSignedIn : user !== null;
  if (!isSignedInNow) return <LandingPage />;
  return (
    <PageShell>
      {subject ? <FromSubject subject={subject} /> : null}
      <NewSortie />
      <div className="mx-auto w-full max-w-lg">
        {/* The list is read with the cookies of the browser, not here. */}
        <Part waiting={<StudioContentLoading />}>
          <ClientOnly fallback={<StudioNotYet />}>
            <YourSorties />
          </ClientOnly>
        </Part>
      </div>
    </PageShell>
  );
}
