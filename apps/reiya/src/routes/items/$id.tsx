import { currentLanguage } from "@shikanime-studio/design/i18n";
import * as Address from "@shikanime-studio/foundation/address";
import { publicPage } from "@shikanime-studio/foundation/public-page";
import { useKeep } from "@shikanime-studio/foundation/use-keep";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { Schema } from "effect";
import { ItemPage } from "../../components/item/ItemPage";
import { wordIn } from "../../i18n/messages";
import { SITE } from "../../lib/config";
import { getItem, itemCopy } from "../../rpc/client";

export const Route = createFileRoute("/items/$id")({
  validateSearch: Schema.toStandardSchemaV1(
    Schema.Struct({ report: Address.orNothing(Schema.Literal("item")) }),
  ),
  loader: async ({ params }) => {
    const item = await getItem(params.id);
    if (item === null) throw notFound();
    return item;
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { card, description } = loaderData;
    const language = currentLanguage();
    return publicPage({
      ...{ site: SITE, name: "Reiya", language, path: card.href },
      title: `${card.title} — Reiya`,
      description: description ?? wordIn(language, "home.lead"),
    });
  },
  component: RouteItem,
});

function RouteItem() {
  const item = Route.useLoaderData();
  const { id } = Route.useParams();
  useKeep(itemCopy(id), item);
  return <ItemPage item={item} />;
}
