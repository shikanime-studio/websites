import { ToastViewport } from "@astryxdesign/core/Toast";
import { studioHead } from "@shikanime-studio/app/head";
import { StudioDocument, StudioRoot } from "@shikanime-studio/app/root";
import { StudioFooter } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import {
  createRootRoute,
  Outlet,
  useRouterState,
} from "@tanstack/react-router";
import appCss from "../assets/global.css?url";
import { Navbar } from "../components/Navbar";
import { NotFound } from "../components/NotFound";
import { catalogs, wordIn } from "../i18n/messages";
import { session } from "../lib/auth-client";
import { ACCOUNTS_SITE } from "../lib/config";
import { usageAtom } from "../lib/drive/drive-atoms";

const APP_NAME = "Transfert";

export const Route = createRootRoute({
  head: () =>
    studioHead({
      css: appCss,
      title: APP_NAME,
      description: wordIn(currentLanguage(), "app.description"),
    }),
  component: RootComponent,
  notFoundComponent: NotFound,
  shellComponent: StudioDocument,
});

function RootComponent() {
  // Not over files that someone received: they are there to download, which
  // takes no account.
  const isReceiving = useRouterState({
    select: ({ location }) => location.pathname.startsWith("/t/"),
  });
  return (
    <StudioRoot
      catalogs={catalogs}
      oneTap={
        isReceiving
          ? undefined
          : {
              accountsSite: ACCOUNTS_SITE,
              app: "transfert",
              onSignedIn: (registry) => {
                registry.refresh(usageAtom);
              },
            }
      }
      session={session}
    >
      <ToastViewport position="bottomEnd" maxVisible={4} />
      <div className="flex min-h-screen flex-col">
        <Navbar />
        <main className="studio-blueprint flex grow flex-col justify-center">
          <Outlet />
        </main>
        <StudioFooter current={APP_NAME} />
      </div>
    </StudioRoot>
  );
}
