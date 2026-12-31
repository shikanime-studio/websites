import type { ReactNode } from "react";
import { StudioWrittenHead } from "@shikanime-studio/design";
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
  return <Outlet />;
}

function RootDocument({ children }: { children: ReactNode }) {
  // An example stands alone, and has no lines behind it.
  const isExample =
    useMatch({ from: "/examples/$name", shouldThrow: false }) !== undefined;
  return (
    // The browser puts the chosen theme on it before React is there.
    <html
      data-astryx-theme="studio"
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
