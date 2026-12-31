import type { ReactNode } from "react";
import { Link } from "@astryxdesign/core/Link";
import { useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { sectionAddress } from "@shikanime-studio/design/settings";
import { OwnKey } from "@shikanime-studio/harness";
import { useWords } from "../../i18n/messages";
import { answererAtom } from "../../lib/ask/ask-model";
import { GetModel } from "./GetModel";
import { SignInButton } from "./SignInButton";

export interface Answering {
  /** Who answers, and what they are sent. */
  about?: string;
  /** Why nothing can be asked here, if that is so. */
  whyNot?: string;
}

interface WithModelProps {
  /** What is sent to a provider, in words. */
  sent: "ask.aboutKey" | "making.aboutKey";
  /** The end of a link to a page that leads back here. */
  search: string;
  children: (answering: Answering) => ReactNode;
}

/** A field to ask a model in, and the ways to get one. */
export function WithModel({ sent, search, children }: WithModelProps) {
  const t = useWords();
  const answerer = useAtomValue(answererAtom(useLanguage()));
  switch (answerer._tag) {
    case "Waiting":
      return children({ whyNot: "" });
    case "BuiltIn":
      return (
        <>
          {children({ about: t("ask.about") })}
          <OtherModel search={search} />
        </>
      );
    case "Provider": {
      const { company } = OwnKey.providers[answerer.account.provider];
      const { name: model } = answerer;
      return (
        <>
          {children({ about: t(sent, { model, company }) })}
          <OtherModel search={search} />
        </>
      );
    }
    case "None":
      return (
        <>
          {answerer.canGet ? (
            <GetModel />
          ) : (
            children({ whyNot: t("ask.missing") })
          )}
          <div className="flex flex-wrap items-center gap-2">
            {OwnKey.ProviderId.literals.map((provider, at) => (
              <SignInButton
                key={provider}
                provider={provider}
                variant={at === 0 ? "primary" : "secondary"}
              />
            ))}
            <OtherModel search={search} />
          </div>
        </>
      );
  }
}

/** The way to the list of models, and to more of them. */
function OtherModel({ search }: { search: string }) {
  const t = useWords();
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
