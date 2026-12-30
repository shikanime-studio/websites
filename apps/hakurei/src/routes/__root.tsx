import type { ReactNode } from "react";
import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import brush from "@fontsource/yuji-boku/files/yuji-boku-latin-400-normal.woff2?url";
import title from "@fontsource/zen-antique/files/zen-antique-latin-400-normal.woff2?url";
import { StudioWrittenHead } from "@shikanime-studio/design";
import { followBubbles } from "@shikanime-studio/design/bubbles";
import { preloadFont } from "@shikanime-studio/design/fonts";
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
import { game, hakurei } from "../lib/addresses";

export const Route = createRootRoute({
  head: () =>
    studioHead({
      css: appCss,
      meta: [hiddenPage],
      links: [
        ...[brush, title].map(preloadFont),
        { rel: "sitemap", href: "/sitemap-index.xml" },
      ],
    }),
  component: RootComponent,
  notFoundComponent: NotFound,
  shellComponent: RootDocument,
});

function RootComponent() {
  useEffect(registerWorker, []);
  useEffect(followBubbles, []);
  return (
    <InternationalizationProvider locale={usePageLanguage(hakurei)}>
      <Outlet />
    </InternationalizationProvider>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  const path = useLocation({ select: ({ pathname }) => pathname });
  return (
    // The browser puts the chosen theme on it before React is there.
    <html lang={usePageLanguage(hakurei)} suppressHydrationWarning>
      <head>
        {/* Before that of the other apps, as a browser takes the first. */}
        <meta content="#120d24" name="theme-color" />
        <StudioWrittenHead
          name={game}
          page={hakurei.has(path) ? path : undefined}
          site={hakurei.site}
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
