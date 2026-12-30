import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { studioHead } from "@shikanime-studio/foundation/head";
import { createFileRoute, Outlet, useLocation } from "@tanstack/react-router";
import siteCss from "../assets/global.css?url";
import { SectionTabs } from "../components/navigation/SectionTabs";
import { SiteHeader } from "../components/navigation/SiteHeader";
import { pageAt } from "../lib/pages";
import { docsSite, sitemapPage } from "../lib/site";

export const Route = createFileRoute("/_site")({
  head: () =>
    studioHead({
      css: siteCss,
      links: [{ rel: "sitemap", href: sitemapPage }],
    }),
  component: SiteLayout,
});

/** The bars around every page, which stay when the page changes. */
function SiteLayout() {
  const page = useLocation({ select: ({ pathname }) => pageAt(pathname) });
  const [section] = page?.path.split("/") ?? [];
  return (
    <InternationalizationProvider locale={docsSite.language}>
      <SiteHeader section={section} />
      <Outlet />
      <SectionTabs section={section} />
    </InternationalizationProvider>
  );
}
