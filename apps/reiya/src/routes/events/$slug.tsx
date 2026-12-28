import { useKeep } from "@shikanime-studio/app/use-keep";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { ConventionPage } from "../../components/convention/ConventionPage";
import { readSlug } from "../../lib/conventions";
import { conventionCopy, getConvention } from "../../rpc/client";

export const Route = createFileRoute("/events/$slug")({
  validateSearch: (search: { open?: unknown }): { open?: string } =>
    typeof search.open === "string" ? { open: search.open } : {},
  loader: async ({ params }) => {
    const slug = readSlug(params.slug);
    const convention = slug === null ? null : await getConvention(slug);
    if (convention === null) throw notFound();
    return convention;
  },
  head: ({ loaderData }) => ({
    meta: loaderData ? [{ title: `${loaderData.name} — Reiya` }] : [],
  }),
  component: RouteConvention,
});

function RouteConvention() {
  const convention = Route.useLoaderData();
  useKeep(conventionCopy(convention.slug), convention);
  return <ConventionPage convention={convention} />;
}
