import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { StudioPageLoading } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { pageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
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
  scope?: string;
}

export const Route = createFileRoute("/consent")({
  component: ConsentPage,
  validateSearch: ({
    client_id,
    scope,
  }: {
    client_id?: unknown;
    scope?: unknown;
  }): ConsentSearch => ({
    ...(typeof client_id === "string" && { client_id }),
    ...(typeof scope === "string" && { scope }),
  }),
  head: () => pageHead(wordIn(currentLanguage(), "consent.title"), "Accounts"),
});

function ConsentPage() {
  const t = useWords();
  const { client_id: app = t("consent.anApp"), scope = "" } = Route.useSearch();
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
          {t("consent.body", { app })}
        </Text>
      </div>
      <Permissions scope={scope} />
      <Divider />
      <ConsentChoice />
    </ConsentShell>
  );
}
