import { ToastViewport } from "@astryxdesign/core/Toast";
import { studioHead } from "@shikanime-studio/app/head";
import { StudioDocument, StudioRoot } from "@shikanime-studio/app/root";
import { StudioFooter } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { createRootRoute, Outlet, useMatchRoute } from "@tanstack/react-router";
import appCss from "../assets/global.css?url";
import { Navbar } from "../components/Navbar";
import { NotFound } from "../components/NotFound";
import { catalogs, wordIn } from "../i18n/messages";
import { session } from "../lib/auth-client";

const APP_NAME = "Accounts";

export const Route = createRootRoute({
  head: () =>
    studioHead({
      css: appCss,
      title: APP_NAME,
      description: wordIn(currentLanguage(), "app.description"),
      links: [{ rel: "icon", type: "image/svg+xml", href: "/favicon.svg" }],
    }),
  component: RootComponent,
  notFoundComponent: NotFound,
  shellComponent: StudioDocument,
});

function RootComponent() {
  // The prompt is a part of another app's page, so it stands alone.
  const isPrompt = Boolean(useMatchRoute()({ to: "/one-tap" }));
  if (isPrompt) {
    return (
      <StudioRoot catalogs={catalogs} session={session}>
        <Outlet />
      </StudioRoot>
    );
  }
  return (
    <StudioRoot catalogs={catalogs} session={session}>
      <ToastViewport position="bottomEnd" maxVisible={4} />
      <div className="flex min-h-screen flex-col">
        <Navbar />
        <main className="grow">
          <Outlet />
        </main>
        <StudioFooter current={APP_NAME} />
      </div>
    </StudioRoot>
  );
}
