import type { ReactNode } from "react";
import { StudioWrittenHead } from "@shikanime-studio/design";
import { studioSite } from "@shikanime-studio/design/apps";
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
  return (
    <StudioWrittenRoot language={language}>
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
      lang={usePageLanguage(studio)}
      suppressHydrationWarning
    >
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
