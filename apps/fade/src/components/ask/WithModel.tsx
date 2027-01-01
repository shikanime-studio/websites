import type { ReactNode } from "react";
import { Link } from "@astryxdesign/core/Link";
import { useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { sectionAddress } from "@shikanime-studio/design/settings";
import { OwnKey } from "@shikanime-studio/harness";
import { useWords } from "../../i18n/messages";
import { answererAtom, modelProgressAtom } from "../../lib/ask/ask-model";
import { Needing } from "../attention/Needing";
import { GetModel } from "./GetModel";

export interface Answering {
  /** Who answers, and what they are sent. */
  about?: string;
  /** The way to the list of models, and to more of them. */
  otherModel?: ReactNode;
  /** Why nothing can be asked here, if that is so. */
  whyNot?: string;
  /** Whether it is asked over the internet, and not in this browser. */
  isRemote?: boolean;
}

interface WithModelProps {
  /** What is sent to a provider, in words. */
  sent: "ask.aboutKey" | "ask.aboutLooking" | "making.aboutKey";
  /** The end of a link to a page that leads back here. */
  search: string;
  children: (answering: Answering) => ReactNode;
}

/** A field to ask a model in, greyed until there is one. */
export function WithModel({ sent, search, children }: WithModelProps) {
  const t = useWords();
  const answerer = useAtomValue(answererAtom(useLanguage()));
  // It leads back to where it is asked.
  const toSettings = {
    href: sectionAddress("/settings", search, "ai"),
    label: t("ask.setUp"),
  };
  const isGetting = useAtomValue(modelProgressAtom) !== null;
  switch (answerer._tag) {
    case "Waiting":
      return children({ whyNot: "" });
    case "BuiltIn":
      return children({
        about: t("ask.about"),
        otherModel: <OtherModel search={search} />,
      });
    case "Provider": {
      const { company } = OwnKey.providers[answerer.account.provider];
      const { name: model } = answerer;
      return children({
        about: t(sent, { model, company }),
        isRemote: true,
        otherModel: <OtherModel search={search} />,
      });
    }
    case "None":
      return isGetting ? (
        <GetModel />
      ) : (
        <Needing of="model" say={{ model: { link: toSettings } }}>
          {children({ whyNot: "" })}
        </Needing>
      );
  }
}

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
