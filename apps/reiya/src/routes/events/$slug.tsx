import { currentLanguage } from "@shikanime-studio/design/i18n";
import { formattingTag } from "@shikanime-studio/design/i18n/languages";
import * as Address from "@shikanime-studio/foundation/address";
import { publicPage } from "@shikanime-studio/foundation/public-page";
import { useKeep } from "@shikanime-studio/foundation/use-keep";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { Schema } from "effect";
import { ConventionPage } from "../../components/convention/ConventionPage";
import { SITE } from "../../lib/config";
import { conventionData, conventionSummary } from "../../lib/convention-data";
import { conventionAddress, readSlug } from "../../lib/conventions";
import { conventionCopy, getConvention } from "../../rpc/client";

export const Route = createFileRoute("/events/$slug")({
  validateSearch: Schema.toStandardSchemaV1(
    Schema.Struct({
      open: Address.orNothing(Address.text),
      modal: Address.orNothing(Schema.Literal("plan")),
    }),
  ),
  loader: async ({ params }) => {
    const slug = readSlug(params.slug);
    const convention = slug === null ? null : await getConvention(slug);
    if (convention === null) throw notFound();
    return convention;
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const language = currentLanguage();
    return publicPage({
      site: SITE,
      path: conventionAddress(loaderData.slug),
      name: "Reiya",
      title: `${loaderData.name} — Reiya`,
      description: conventionSummary(loaderData, formattingTag[language]),
      language,
      data: conventionData(SITE, loaderData),
    });
  },
  component: RouteConvention,
});

function RouteConvention() {
  const convention = Route.useLoaderData();
  useKeep(conventionCopy(convention.slug), convention);
  return <ConventionPage convention={convention} />;
}
