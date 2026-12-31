import type { ReactNode } from "react";
import { StudioFrame, StudioWrittenHead } from "@shikanime-studio/design";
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
import { Navbar } from "../components/navigation/Navbar";
import { NotFound } from "../components/pages/NotFound";
import { links } from "../lib/addresses";

const APP_NAME = "Links";

export const Route = createRootRoute({
  head: () => studioHead({ css: appCss, meta: [hiddenPage] }),
  component: RootComponent,
  notFoundComponent: NotFound,
  shellComponent: RootDocument,
});

function RootComponent() {
  const language = usePageLanguage(links);
  return (
    <StudioWrittenRoot language={language}>
      <StudioFrame header={<Navbar language={language} name={APP_NAME} />}>
        <div className="studio-shell studio-shell--narrow my-auto flex flex-col gap-6 py-8">
          <Outlet />
        </div>
      </StudioFrame>
    </StudioWrittenRoot>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  const path = useLocation({ select: ({ pathname }) => pathname });
  return (
    // The browser puts the chosen theme on it before React is there.
    <html
      data-astryx-theme="studio"
      lang={usePageLanguage(links)}
      suppressHydrationWarning
    >
      <head>
        <StudioWrittenHead
          name={APP_NAME}
          page={links.has(path) ? path : undefined}
          site={links.site}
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
