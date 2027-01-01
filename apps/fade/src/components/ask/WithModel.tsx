import type { ReactNode } from "react";
import { Link } from "@astryxdesign/core/Link";
import { useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { sectionAddress } from "@shikanime-studio/design/settings";
import { OwnKey } from "@shikanime-studio/harness";
import { useWords } from "../../i18n/messages";
import { answererAtom, modelProgressAtom } from "../../lib/ask/ask-model";
import { assistants } from "../../lib/ask/makers";
import { Needing } from "../attention/Needing";
import { ConnectAssistant, OfferAssistant } from "./ConnectAssistant";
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
  /** Whether the steps to Codex or Claude of this computer have room here. */
  canConnect?: boolean;
  children: (answering: Answering) => ReactNode;
}

/** A field to ask a model in, greyed until there is one. */
export function WithModel({ sent, children, ...place }: WithModelProps) {
  const t = useWords();
  const answerer = useAtomValue(answererAtom(useLanguage()));
  const other = <OtherModel search={place.search} />;
  const withOffer = (
    <>
      {other}
      {place.canConnect && <OfferAssistant />}
    </>
  );
  switch (answerer._tag) {
    case "Waiting":
      return children({ whyNot: "" });
    case "BuiltIn":
      return children({ about: t("ask.about"), otherModel: withOffer });
    case "Provider": {
      const { company } = OwnKey.providers[answerer.account.provider];
      const about = t(sent, { model: answerer.name, company });
      return children({ about, isRemote: true, otherModel: withOffer });
    }
    case "Assistant": {
      const { company, name } = assistants[answerer.assistant];
      const about = t(sent, { model: name, company });
      return answerer.state === "ready" ? (
        children({ about, isRemote: true, otherModel: other })
      ) : (
        <NotRunning {...place} name={name}>
          {children}
        </NotRunning>
      );
    }
    case "None":
      return (
        <NoModel {...place} canGet={answerer.canGet}>
          {children}
        </NoModel>
      );
  }
}

type PlaceProps = Omit<WithModelProps, "sent">;

/** For who has no model at all yet. */
function NoModel({ canGet, ...place }: PlaceProps & { canGet: boolean }) {
  const t = useWords();
  const isGetting = useAtomValue(modelProgressAtom) !== null;
  if (isGetting) return <GetModel />;
  if (!place.canConnect) return <Greyed {...place} />;
  return place.children({
    whyNot: t(canGet ? "ask.toSetUp" : "ask.toSignIn"),
    otherModel: (
      <>
        <ToSettings label={t("ask.setUp")} search={place.search} />
        <ConnectAssistant />
      </>
    ),
  });
}

/** For an assistant of the computer that isn't there now. */
function NotRunning({ name, ...place }: PlaceProps & { name: string }) {
  const t = useWords();
  if (!place.canConnect) return <Greyed {...place} />;
  return place.children({
    whyNot: t("ask.companion.cantAnswer", { assistant: name }),
    otherModel: (
      <>
        <OtherModel search={place.search} />
        <ConnectAssistant />
      </>
    ),
  });
}

/** With the way to the settings, which leads back to where it is asked. */
function Greyed({ search, children }: PlaceProps) {
  const t = useWords();
  const link = {
    href: sectionAddress("/settings", search, "ai"),
    label: t("ask.setUp"),
  };
  return (
    <Needing of="model" say={{ model: { link } }}>
      {children({ whyNot: "" })}
    </Needing>
  );
}

function OtherModel({ search }: { search: string }) {
  const t = useWords();
  return <ToSettings label={t("ask.useKey")} search={search} />;
}

/** To the models, where all of them are chosen and set up. */
function ToSettings({ label, search }: { label: string; search: string }) {
  return (
    <Link
      className="inline-flex min-h-10 items-center"
      href={sectionAddress("/settings", search, "ai")}
      type="supporting"
    >
      {label}
    </Link>
  );
}
