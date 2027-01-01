import {
  PageShell,
  StudioContentLoading,
  StudioNotYet,
} from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { Part } from "@shikanime-studio/foundation/loading/part";
import { publicHome } from "@shikanime-studio/foundation/public-page";
import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { LandingPage } from "../components/landing/LandingPage";
import { OwnPage } from "../components/own-page/OwnPage";
import { wordIn } from "../i18n/messages";
import { SITE } from "../lib/config";
import { readHomeSearch } from "../lib/links/search";
import { isSignedIn } from "../lib/signed-in";

export const Route = createFileRoute("/")({
  validateSearch: (search) => readHomeSearch(search),
  loader: isSignedIn,
  // A window that opens does not change who is asking.
  shouldReload: ({ cause }) => cause !== "stay",
  head: () => {
    const language = currentLanguage();
    return publicHome({
      site: SITE,
      name: "Links",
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
  const isSignedInNow = user === undefined ? wasSignedIn : user !== null;
  if (!isSignedInNow) return <LandingPage />;
  return (
    <PageShell>
      {/* It is read with the cookies of the browser, not here. */}
      <Part waiting={<StudioContentLoading />}>
        <ClientOnly fallback={<StudioNotYet />}>
          <OwnPage />
        </ClientOnly>
      </Part>
    </PageShell>
  );
}
