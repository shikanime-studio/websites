import type { ReactNode } from "react";
import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { StudioWrittenHead } from "@shikanime-studio/design";
import { studioSite } from "@shikanime-studio/design/apps";
import { followBubbles } from "@shikanime-studio/design/bubbles";
import { StudioMeasuringNote } from "@shikanime-studio/design/measuring";
import { hiddenPage } from "@shikanime-studio/design/search/page-tags";
import { studioHead } from "@shikanime-studio/foundation/head";
import { usePageLanguage } from "@shikanime-studio/foundation/use-page-language";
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
import { NotFound } from "../components/pages/NotFound";
import { studio } from "../lib/addresses";

export const Route = createRootRoute({
  head: () =>
    studioHead({
      css: appCss,
      meta: [hiddenPage],
      links: [{ rel: "sitemap", href: "/sitemap-index.xml" }],
    }),
  component: RootComponent,
  notFoundComponent: NotFound,
  shellComponent: RootDocument,
});

function RootComponent() {
  const language = usePageLanguage(studio);
  useEffect(registerWorker, []);
  useEffect(followBubbles, []);
  return (
    <InternationalizationProvider locale={language}>
      <Outlet />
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
    <html lang={usePageLanguage(studio)} suppressHydrationWarning>
      <head>
        <StudioWrittenHead
          name={studioSite.name}
          page={studio.has(path) ? path : undefined}
          site={studio.site}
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
