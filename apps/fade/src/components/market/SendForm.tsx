import type { SentModule } from "@shikanime-studio/fade-sdk/shared-module";
import type { Sendable } from "../../lib/market/sendable";
import type { Tried } from "../../lib/plugins/tried";
import type { SaidCheck } from "./CheckList";
import { useAtomValue } from "@effect/atom-react";
import { NewVersionSchema } from "@shikanime-studio/fade-sdk/shared-module";
import { Option, Schema } from "effect";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useContentChecks } from "../../hooks/market/useContentChecks";
import { useWords } from "../../i18n/messages";
import { hasLink, nextAudience } from "../../lib/market/sent";
import {
  triedPicturesAtom,
  triedValuesAtom,
} from "../../lib/plugins/tried-atoms";
import { TriedPicture } from "../plugins/TriedPicture";
import { TrySliders } from "../plugins/TrySliders";
import { AudienceChoice } from "./AudienceChoice";
import { CheckList } from "./CheckList";
import { PassModuleOn } from "./PassModuleOn";
import { SendButton } from "./SendButton";
import { WordsForm } from "./WordsForm";

interface SendFormProps {
  sendable: Sendable;
  /** What was sent of it last. */
  before: SentModule | undefined;
  author: string;
  isSignedIn: boolean;
}

/** For whether the words alone are right. */
const anyContent = { _tag: "effect", source: "-" };

const readVersion = Schema.decodeUnknownOption(NewVersionSchema);

/** What is written about a module, and what is still wrong with it. */
function useSendForm({
  sendable: { id, name = "", content },
  before,
  author,
}: Omit<SendFormProps, "isSignedIn">) {
  const t = useWords();
  const [words, setWords] = useState(
    before?.words ?? { name, author, about: "", tags: [] },
  );
  const [audience, setAudience] = useState(() => nextAudience(before));
  const tried: Tried = { ...content, id };
  const values = useAtomValue(triedValuesAtom(tried));
  const pictures = getOrElse(
    useAtomValue(triedPicturesAtom(tried)),
    () => null,
  );
  const checks = useContentChecks(content, tried);
  const version = readVersion({
    ...{ module: id, audience, words },
    content:
      content._tag === "effect" ? { ...content, shown: values } : content,
  });
  const hasWords = Option.isSome(
    readVersion({ module: id, audience, words, content: anyContent }),
  );
  const isGood = checks.every(({ state }) => state === "done");
  const wordsCheck: SaidCheck = {
    ...{ key: "words", state: hasWords ? "done" : "missing" },
    text: t(
      audience === "link" ? "market.checkWordsLink" : "market.checkWords",
    ),
  };
  return {
    ...{ words, setWords, audience, setAudience, tried },
    /** Nothing while something is still wrong with it. */
    version:
      isGood && pictures
        ? Option.getOrNull(
            Option.map(version, (one) => ({
              ...one,
              ...(pictures.length > 0 && { pictures }),
            })),
          )
        : null,
    hasPictures: pictures !== null && pictures.length > 0,
    checks: [wordsCheck, ...checks],
  };
}

/** What everyone reads about a module, on what it does to the open photo. */
export function SendForm({ isSignedIn, ...sent }: SendFormProps) {
  const { sendable, before } = sent;
  const { id, content } = sendable;
  const { words, setWords, audience, setAudience, tried, checks, ...ready } =
    useSendForm(sent);
  const t = useWords();
  return (
    <div className="grid items-start gap-6 md:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-3">
        <TriedPicture name={words.name} tried={tried} />
        {content._tag === "effect" && <TrySliders tried={tried} />}
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <AudienceChoice
          audience={audience}
          isOffered={typeof before?.shown === "number"}
          onChange={setAudience}
        />
        <WordsForm audience={audience} words={words} onChange={setWords} />
        <CheckList checks={checks} />
        {ready.hasPictures && (
          <p className="m-0">{t("pictureEffect.goesAlong")}</p>
        )}
        <SendButton
          {...{ isSignedIn, id }}
          audience={audience}
          version={ready.version}
        >
          {before && hasLink(before) && (
            <PassModuleOn module={id} name={words.name} />
          )}
        </SendButton>
      </div>
    </div>
  );
}
