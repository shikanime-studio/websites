import type { ReactNode } from "react";
import title from "@fontsource/kaisei-tokumin/files/kaisei-tokumin-latin-800-normal.woff2?url";
import { StudioWrittenHead } from "@shikanime-studio/design";
import { preloadFont } from "@shikanime-studio/design/fonts";
import { hiddenPage } from "@shikanime-studio/design/search/page-tags";
import { studioHead } from "@shikanime-studio/foundation/head";
import { usePageLanguage } from "@shikanime-studio/foundation/use-page-language";
import { StudioWrittenRoot } from "@shikanime-studio/foundation/written-root";
import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
  useLocation,
} from "@tanstack/react-router";
import appCss from "../assets/global.css?url";
import { NotFound } from "../components/pages/NotFound";
import { game, hakurei } from "../lib/addresses";

export const Route = createRootRoute({
  head: () =>
    studioHead({
      css: appCss,
      meta: [hiddenPage],
      links: [
        preloadFont(title),
        { rel: "sitemap", href: "/sitemap-index.xml" },
      ],
    }),
  component: RootComponent,
  notFoundComponent: NotFound,
  shellComponent: RootDocument,
});

function RootComponent() {
  return (
    <StudioWrittenRoot language={usePageLanguage(hakurei)}>
      <Outlet />
    </StudioWrittenRoot>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  const path = useLocation({ select: ({ pathname }) => pathname });
  return (
    // The browser puts the chosen theme on it before React is there.
    <html
      data-astryx-theme="studio"
      lang={usePageLanguage(hakurei)}
      suppressHydrationWarning
    >
      <head>
        {/* Before that of the other apps, as a browser takes the first. */}
        <meta
          content="#f7fafc"
          media="(prefers-color-scheme: light)"
          name="theme-color"
        />
        <meta
          content="#121b29"
          media="(prefers-color-scheme: dark)"
          name="theme-color"
        />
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
