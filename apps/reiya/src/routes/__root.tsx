import type { ReactNode } from "react";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { ToastViewport } from "@astryxdesign/core/Toast";
import { studioHead } from "@shikanime-studio/app/head";
import { StudioDocument, StudioRoot } from "@shikanime-studio/app/root";
import { StudioFrame } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { createRootRoute, Outlet } from "@tanstack/react-router";
import appCss from "../assets/global.css?url";
import { Footer } from "../components/Footer";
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
  const isPhone = useMediaQuery("(max-width: 767.98px)");
  return (
    <StudioRoot
      catalogs={catalogs}
      oneTap={{ accountsSite: ACCOUNTS_SITE, app: "reiya" }}
      session={session}
    >
      {/* On a phone the tabs are at the foot, so messages come from above. */}
      <ToastViewport
        maxVisible={4}
        position={isPhone ? "topEnd" : "bottomEnd"}
      />
      <StudioFrame footer={<Footer />} header={<Navbar />} tabs={<TabBar />}>
        <Outlet />
      </StudioFrame>
    </StudioRoot>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return <StudioDocument installAs={APP_NAME}>{children}</StudioDocument>;
}
