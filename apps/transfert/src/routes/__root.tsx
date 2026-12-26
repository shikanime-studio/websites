import { LinkProvider } from "@astryxdesign/core/Link";
import { Theme as AstryxTheme } from "@astryxdesign/core/theme";
import { ToastViewport } from "@astryxdesign/core/Toast";
import { RegistryProvider } from "@effect/atom-react";
import {
  StudioFooter,
  StudioHeader,
  StudioMark,
} from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { studioTheme } from "@shikanime-studio/design/theme";
import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import appCss from "../assets/global.css?url";
import { NotFound } from "../components/NotFound";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Transfert" },
      {
        name: "description",
        content: "Send files that expire. No accounts.",
      },
      {
        name: "theme-color",
        content: "#f2f1ec",
        media: "(prefers-color-scheme: light)",
      },
      {
        name: "theme-color",
        content: "#141413",
        media: "(prefers-color-scheme: dark)",
      },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      // In dev, StyleX serves its rules from here instead of from app.css.
      ...(import.meta.env.DEV
        ? [{ rel: "stylesheet", href: "/virtual:stylex.css" }]
        : []),
    ],
  }),
  component: RootComponent,
  notFoundComponent: NotFound,
  shellComponent: RootDocument,
});

function RootComponent() {
  return (
    <RegistryProvider>
      <AstryxTheme theme={studioTheme} mode="system">
        <LinkProvider component={RouterLink}>
          <ToastViewport position="bottomEnd" maxVisible={4} />
          <div className="flex min-h-screen flex-col">
            <StudioHeader
                brand={{ name: "Transfert", href: "/" }}
                renderLink={RouterLink}
              />
            <main className="studio-blueprint flex grow flex-col justify-center">
              <Outlet />
            </main>
            <StudioFooter
              brand={{
                name: "Shikanime Studio",
                href: "https://shikanime.studio",
                mark: <StudioMark size={24} />,
              }}
              links={[
                {
                  href: "https://shikanime.studio",
                  label: "Studio ↗",
                  external: true,
                },
              ]}
              note={`© ${String(new Date().getFullYear())} Shikanime Studio`}
            />
          </div>
        </LinkProvider>
      </AstryxTheme>
    </RegistryProvider>
  );
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-astryx-theme="studio">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
