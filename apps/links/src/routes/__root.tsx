import type { ReactNode } from "react";
import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { studioHead } from "@shikanime-studio/app/head";
import { StudioWrittenHead } from "@shikanime-studio/design";
import { followBubbles } from "@shikanime-studio/design/bubbles";
import { StudioMeasuringNote } from "@shikanime-studio/design/measuring";
import { hiddenPage } from "@shikanime-studio/design/search/page-tags";
import { registerWorker } from "@shikanime-studio/offline/register";
import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
  useLocation,
} from "@tanstack/react-router";
import { useEffect } from "react";
import appCss from "../assets/global.css?url";
import { Navbar } from "../components/navigation/Navbar";
import { NotFound } from "../components/pages/NotFound";
import { usePageLanguage } from "../hooks/usePageLanguage";
import { pageAt, site } from "../lib/addresses";

const APP_NAME = "Links";

export const Route = createRootRoute({
  head: () => studioHead({ css: appCss, meta: [hiddenPage] }),
  component: RootComponent,
  notFoundComponent: NotFound,
  shellComponent: RootDocument,
});

function RootComponent() {
  const language = usePageLanguage();
  useEffect(registerWorker, []);
  useEffect(followBubbles, []);
  return (
    <InternationalizationProvider locale={language}>
      <Navbar language={language} name={APP_NAME} />
      <main className="studio-blueprint grid min-h-[calc(100dvh-var(--studio-header-height)-1px)] place-items-center py-8">
        <div className="studio-shell studio-shell--narrow flex flex-col gap-6">
          <Outlet />
        </div>
      </main>
      <StudioMeasuringNote
        host={import.meta.env.PUBLIC_MIXPANEL_API_HOST}
        language={language}
        token={import.meta.env.PUBLIC_MIXPANEL_TOKEN}
      />
    </InternationalizationProvider>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  const path = useLocation({ select: ({ pathname }) => pathname });
  return (
    // The browser puts the chosen theme on it before React is there.
    <html lang={usePageLanguage()} suppressHydrationWarning>
      <head>
        <StudioWrittenHead
          name={APP_NAME}
          page={pageAt(path) ? path : undefined}
          site={site}
        />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
