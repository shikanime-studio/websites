import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { StudioPageLoading } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { pageHead } from "@shikanime-studio/foundation/head";
import {
  assistantNamed,
  programsClient,
} from "@shikanime-studio/sdk/assistants";
import { createFileRoute } from "@tanstack/react-router";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { ConsentBack } from "../components/consent/ConsentBack";
import { ConsentChoice } from "../components/consent/ConsentChoice";
import { ConsentFootnote } from "../components/consent/ConsentFootnote";
import { ConsentParties } from "../components/consent/ConsentParties";
import { ConsentShell } from "../components/consent/ConsentShell";
import { Permissions } from "../components/consent/Permissions";
import { SignInFirst } from "../components/consent/SignInFirst";
import { useWords, wordIn } from "../i18n/messages";
import { session as studio } from "../lib/auth-client";

interface ConsentSearch {
  client_id?: string;
  redirect_uri?: string;
  scope?: string;
}

export const Route = createFileRoute("/consent")({
  component: ConsentPage,
  validateSearch: ({
    client_id,
    redirect_uri,
    scope,
  }: {
    client_id?: unknown;
    redirect_uri?: unknown;
    scope?: unknown;
  }): ConsentSearch => ({
    ...(typeof client_id === "string" && { client_id }),
    ...(typeof redirect_uri === "string" && { redirect_uri }),
    ...(typeof scope === "string" && { scope }),
  }),
  head: () => pageHead(wordIn(currentLanguage(), "consent.title"), "Accounts"),
});

function ConsentPage() {
  const t = useWords();
  const {
    client_id: app = t("consent.anApp"),
    redirect_uri: back,
    scope = "",
  } = Route.useSearch();
  // What is not one of our sites, by the name that people know it by.
  const visitor =
    app === programsClient ? t("consent.programs") : assistantNamed(app);
  const asked = useAtomValue(studio.sessionAtom);
  const session = getOrElse(asked, () => null);

  // Over asking someone to sign in who already is.
  if (isInitial(asked)) return <StudioPageLoading />;
  if (!session?.user) return <SignInFirst />;

  return (
    <ConsentShell after={<ConsentFootnote />}>
      <ConsentParties user={session.user} />
      <div className="flex flex-col gap-2">
        <Heading level={1} type="display-3">
          {t("consent.title")}
        </Heading>
        <Text color="secondary" textWrap="balance">
          {t("consent.body", { app: visitor ?? app })}
        </Text>
      </div>
      <Permissions scope={scope} />
      {visitor && back ? <ConsentBack address={back} /> : null}
      <Divider />
      <ConsentChoice />
    </ConsentShell>
  );
}
