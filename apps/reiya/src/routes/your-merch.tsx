import {
  PageShell,
  StudioBlockLoading,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import * as Address from "@shikanime-studio/foundation/address";
import { SignedIn } from "@shikanime-studio/foundation/auth/client";
import { pageHead } from "@shikanime-studio/foundation/head";
import { useKeep } from "@shikanime-studio/foundation/use-keep";
import { createFileRoute } from "@tanstack/react-router";
import { Schema } from "effect";
import { OwnMerchPage } from "../components/own-merch/OwnMerchPage";
import { useWords, wordIn } from "../i18n/messages";
import { getCategories, categories as kept } from "../rpc/client";

export const Route = createFileRoute("/your-merch")({
  validateSearch: Schema.toStandardSchemaV1(
    Schema.Struct({
      /** The piece that is written, or "new". */
      item: Address.orNothing(Address.text),
      artist: Address.orNothing(Schema.Literal("edit")),
    }),
  ),
  shouldReload: ({ cause }) => cause !== "stay",
  loader: getCategories,
  head: () => pageHead(wordIn(currentLanguage(), "own.title"), "Reiya"),
  component: YourMerch,
});

function YourMerch() {
  const t = useWords();
  const categories = Route.useLoaderData();
  useKeep(kept, categories);
  return (
    <PageShell>
      <StudioPageHeader title={t("own.title")} />
      <SignedIn
        waiting={<StudioBlockLoading height={320} />}
        why={t("own.signIn")}
      >
        {() => <OwnMerchPage categories={categories} />}
      </SignedIn>
    </PageShell>
  );
}
