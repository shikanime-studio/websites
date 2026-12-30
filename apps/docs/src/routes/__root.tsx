import type { ReactNode } from "react";
import { StudioWrittenHead } from "@shikanime-studio/design";
import { followBubbles } from "@shikanime-studio/design/bubbles";
import { hiddenPage } from "@shikanime-studio/design/search/page-tags";
import { registerWorker } from "@shikanime-studio/offline/register";
import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
  useMatch,
} from "@tanstack/react-router";
import { useEffect } from "react";
import { docsSite } from "../lib/site";

export const Route = createRootRoute({
  head: () => ({ meta: [{ charSet: "utf-8" }, hiddenPage] }),
  component: RootComponent,
  shellComponent: RootDocument,
});

function RootComponent() {
  useEffect(registerWorker, []);
  useEffect(followBubbles, []);
  return <Outlet />;
}

function RootDocument({ children }: { children: ReactNode }) {
  // An example has the look of an app, and not that of the docs.
  const isExample =
    useMatch({ from: "/examples/$name", shouldThrow: false }) !== undefined;
  return (
    // The browser puts the chosen theme on it before React is there.
    <html
      data-astryx-theme={isExample ? "studio" : undefined}
      lang={docsSite.language}
      suppressHydrationWarning
    >
      <head>
        <StudioWrittenHead name="Docs" site={docsSite.site} />
        <HeadContent />
      </head>
      <body className={isExample ? undefined : "studio-frame"}>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
