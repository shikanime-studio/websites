import {
  siteData,
  trailData,
} from "@shikanime-studio/design/search/linked-data";
import { publicPage } from "@shikanime-studio/foundation/public-page";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { DocsArticle } from "../../components/pages/DocsArticle";
import { NotFound } from "../../components/pages/NotFound";
import { addressOf } from "../../lib/addresses";
import { docsPages, pageAt } from "../../lib/pages";
import { docsSite, lostPage } from "../../lib/site";
import { loadPageText } from "../../lib/text/page-texts";
import { namedTrailOf } from "../../lib/trail";

export const Route = createFileRoute("/_site/$")({
  loader: async ({ location }) => {
    const page = pageAt(location.pathname);
    if (!page) {
      // Written as a page like any other, for Cloudflare to show at every
      // address without one. React finds another address there than the one it
      // was written for, and draws it again.
      if (location.pathname.startsWith(lostPage)) return undefined;
      throw notFound();
    }
    // Only the summary goes along in the page: its text is there already.
    const { summary = docsSite.description } = await loadPageText(page.file);
    return { page, summary };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { page, summary: description } = loaderData;
    const { site, name } = docsSite;
    const path = addressOf(page.path);
    return publicPage({
      ...docsSite,
      path,
      title: `${page.title} | ${name}`,
      description,
      data: [
        path === "/"
          ? siteData({ ...docsSite, description })
          : trailData(
              site,
              namedTrailOf(docsPages, page.path).map((step) => ({
                path: addressOf(step.path),
                label: step.label,
              })),
            ),
      ],
    });
  },
  component: PageRoute,
  // Here, so that it stands between the bars.
  notFoundComponent: NotFound,
});

function PageRoute() {
  const data = Route.useLoaderData();
  return data ? (
    <DocsArticle key={data.page.path} page={data.page} />
  ) : (
    <NotFound />
  );
}
