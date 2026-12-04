import type { ErrorComponentProps } from "@tanstack/react-router";
import { Button } from "@astryxdesign/core/Button";
import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { LinkProvider } from "@astryxdesign/core/Link";
import { Theme as AstryxTheme } from "@astryxdesign/core/theme";
import { ToastViewport } from "@astryxdesign/core/Toast";
import { RegistryProvider } from "@effect/atom-react";
import { StudioFooter } from "@shikanime-studio/design";
import {
  createRootRoute,
  HeadContent,
  Link,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import appCss from "../assets/global.css?url";
import { SortiesMark } from "../components/marks";
import { MESSAGES, MESSAGES_BY_LOCALE } from "../i18n";
import { sortiesTheme } from "../theme/sorties";

/**
 * Astryx components render links through `LinkProvider`; this is the adapter
 * that routes them through TanStack Router instead of a full page load.
 */
function RouterLink({
  href,
  ...rest
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
  "aria-label"?: string;
  "aria-current"?: "page";
  target?: string;
  rel?: string;
}) {
  return <Link to={href} {...rest} />;
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Sorties — find the evening everyone is free" },
      {
        name: "description",
        content:
          "Pick a place, connect a calendar, and see the first hour the whole group is actually free. One link, one event.",
      },
      { name: "theme-color", content: "#f7f6f3", media: "(prefers-color-scheme: light)" },
      { name: "theme-color", content: "#131413", media: "(prefers-color-scheme: dark)" },
      { property: "og:title", content: "Sorties" },
      {
        property: "og:description",
        content: "Find the evening everyone is free — then put it in every calendar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/icon.svg", type: "image/svg+xml" },
    ],
  }),
  component: RootComponent,
  errorComponent: RootError,
  notFoundComponent: NotFound,
  shellComponent: RootDocument,
});

function RootComponent() {
  return (
    <RegistryProvider>
      <InternationalizationProvider locale="en" messages={MESSAGES_BY_LOCALE}>
        <LinkProvider component={RouterLink}>
          <AstryxTheme mode="system" theme={sortiesTheme}>
            <ToastViewport position="bottomEnd" maxVisible={3} />
            <div className="flex min-h-dvh flex-col">
              <Header />
              <main className="grow">
                <Outlet />
              </main>
              <StudioFooter
                brand={{
                  name: "Shikanime Studio",
                  href: "https://shikanime.studio",
                  mark: (
                    <span className="flex size-6 items-center justify-center text-[10px] font-semibold">
                      S
                    </span>
                  ),
                }}
                links={[
                  {
                    href: "https://shikanime.studio",
                    label: "Studio ↗",
                    external: true,
                  },
                  {
                    href: "https://reiya.shikanime.studio",
                    label: "Reiya ↗",
                    external: true,
                  },
                ]}
                note={`© ${String(new Date().getFullYear())} Shikanime Studio`}
              />
            </div>
          </AstryxTheme>
        </LinkProvider>
      </InternationalizationProvider>
    </RegistryProvider>
  );
}

function Header() {
    return (
    <header className="sticky top-0 z-40 border-b border-[var(--so-line)] bg-[color-mix(in_oklab,var(--so-canvas)_90%,transparent)] backdrop-blur-md">
      <div className="studio-shell flex h-[var(--so-header)] items-center justify-between gap-6">
        <Link
          to="/"
          className="flex items-center gap-2.5 text-[var(--so-ink)] no-underline"
        >
          <SortiesMark size={20} />
          <span className="studio-display text-[17px] leading-none">
            Sorties
          </span>
        </Link>
        <Link
          to="/new"
          className="text-[13px] text-[var(--so-ink-soft)] no-underline transition-colors hover:text-[var(--so-ink)]"
        >
          {MESSAGES.nav.newSortie}
        </Link>
      </div>
    </header>
  );
}

function RootError({ reset }: ErrorComponentProps) {
    return (
    <AstryxTheme mode="system" theme={sortiesTheme}>
      <div className="studio-shell flex min-h-[70vh] flex-col justify-center py-24">
        <p className="so-eyebrow">{MESSAGES.common.errorTitle}</p>
        <p className="so-lede mt-4">{MESSAGES.common.errorBody}</p>
        <div className="mt-7">
          <Button
            label={MESSAGES.common.retry}
            onClick={() => {
              reset();
            }}
            variant="primary"
          />
        </div>
      </div>
    </AstryxTheme>
  );
}

function NotFound() {
    return (
    <div className="studio-shell flex min-h-[62vh] flex-col justify-center py-24">
      <p className="so-eyebrow">404</p>
      <h1 className="so-display mt-4 text-[clamp(2rem,5vw,3rem)]">
        {MESSAGES.common.notFoundTitle}
      </h1>
      <p className="so-lede mt-4">{MESSAGES.common.notFoundBody}</p>
      <div className="mt-8">
        <Link
          to="/"
          className="text-[13px] text-[var(--so-ink)] underline underline-offset-4"
        >
          {MESSAGES.common.backHome}
        </Link>
      </div>
    </div>
  );
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html data-astryx-theme="neutral" lang="en">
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
