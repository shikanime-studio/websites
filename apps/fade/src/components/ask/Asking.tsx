import { Link } from "@astryxdesign/core/Link";
import { useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { sectionAddress } from "@shikanime-studio/design/settings";
import { OwnKey } from "@shikanime-studio/harness";
import { useWorkspaceSearch } from "../../hooks/workspace/useWorkspace";
import { useWords } from "../../i18n/messages";
import { answererAtom } from "../../lib/ask/ask-model";
import { AskField } from "./AskField";
import { GetModel } from "./GetModel";
import { SignInButton } from "./SignInButton";

/** Where to say what to do with the photo, and what came of that. */
export function Asking() {
  const t = useWords();
  const answerer = useAtomValue(answererAtom(useLanguage()));
  switch (answerer._tag) {
    case "Waiting":
      return <AskField whyNot="" />;
    case "BuiltIn":
      return (
        <>
          <AskField about={t("ask.about")} />
          <OtherModel />
        </>
      );
    case "Provider": {
      const { company } = OwnKey.providers[answerer.account.provider];
      const { name: model } = answerer;
      return (
        <>
          <AskField about={t("ask.aboutKey", { model, company })} />
          <OtherModel />
        </>
      );
    }
    case "None":
      return (
        <>
          {answerer.canGet ? (
            <GetModel />
          ) : (
            <AskField whyNot={t("ask.missing")} />
          )}
          <div className="flex flex-wrap items-center gap-2">
            {OwnKey.ProviderId.literals.map((provider, at) => (
              <SignInButton
                key={provider}
                provider={provider}
                variant={at === 0 ? "primary" : "secondary"}
              />
            ))}
            <OtherModel />
          </div>
        </>
      );
  }
}

/** The way to the list of models, and to more of them. */
function OtherModel() {
  const t = useWords();
  const search = useWorkspaceSearch();
  return (
    <Link
      className="inline-flex min-h-10 items-center"
      href={sectionAddress("/settings", search, "ai")}
      type="supporting"
    >
      {t("ask.useKey")}
    </Link>
  );
}
