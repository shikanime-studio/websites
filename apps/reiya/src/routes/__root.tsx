import type { ReactNode } from "react";
import { studioHead } from "@shikanime-studio/app/head";
import { StudioDocument, StudioRoot } from "@shikanime-studio/app/root";
import { StudioFrame } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { createRootRoute, Outlet } from "@tanstack/react-router";
import appCss from "../assets/global.css?url";
import { Navbar } from "../components/Navbar";
import { NotFound } from "../components/NotFound";
import { TabBar } from "../components/TabBar";
import { catalogs, wordIn } from "../i18n/messages";
import { session } from "../lib/auth-client";
import { ACCOUNTS_SITE } from "../lib/config";

const APP_NAME = "Reiya";

export const Route = createRootRoute({
  head: () =>
    studioHead({
      css: appCss,
      title: APP_NAME,
      description: wordIn(currentLanguage(), "app.description"),
      links: [{ rel: "icon", href: "/favicon.ico" }],
    }),
  component: RootComponent,
  notFoundComponent: NotFound,
  shellComponent: RootDocument,
});

function RootComponent() {
  return (
    <StudioRoot
      catalogs={catalogs}
      oneTap={{ accountsSite: ACCOUNTS_SITE, app: "reiya" }}
      session={session}
    >
      <StudioFrame header={<Navbar />} tabs={<TabBar />}>
        <Outlet />
      </StudioFrame>
    </StudioRoot>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return <StudioDocument installAs={APP_NAME}>{children}</StudioDocument>;
}
