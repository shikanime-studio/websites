import type { SentModule } from "@shikanime-studio/fade-sdk/shared-module";
import type { Sendable } from "../../lib/market/sendable";
import type { Tried } from "../../lib/plugins/tried";
import { useAtomValue } from "@effect/atom-react";
import { NewVersionSchema } from "@shikanime-studio/fade-sdk/shared-module";
import { Option, Schema } from "effect";
import { useState } from "react";
import { useContentChecks } from "../../hooks/market/useContentChecks";
import { useWords } from "../../i18n/messages";
import { triedValuesAtom } from "../../lib/plugins/tried-atoms";
import { TriedPicture } from "../plugins/TriedPicture";
import { TrySliders } from "../plugins/TrySliders";
import { CheckList } from "./CheckList";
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

/** What everyone reads about a module, on what it does to the open photo. */
export function SendForm({
  sendable: { id, name = "", content },
  before,
  author,
  isSignedIn,
}: SendFormProps) {
  const t = useWords();
  const [words, setWords] = useState(
    before?.words ?? { name, author, about: "", tags: [] },
  );
  const tried: Tried = { ...content, id };
  const values = useAtomValue(triedValuesAtom(tried));
  const checks = useContentChecks(content, tried);
  const version = readVersion({
    ...{ module: id, words },
    content:
      content._tag === "effect" ? { ...content, shown: values } : content,
  });
  const hasWords = Option.isSome(
    readVersion({ module: id, words, content: anyContent }),
  );
  const isGood = checks.every(({ state }) => state === "done");
  return (
    <div className="grid items-start gap-6 md:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-3">
        <TriedPicture name={words.name} tried={tried} />
        {content._tag === "effect" && <TrySliders tried={tried} />}
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <WordsForm words={words} onChange={setWords} />
        <CheckList
          checks={[
            {
              ...{ key: "words", state: hasWords ? "done" : "missing" },
              text: t("market.checkWords"),
            },
            ...checks,
          ]}
        />
        <SendButton
          {...{ isSignedIn, id }}
          version={isGood ? Option.getOrNull(version) : null}
        />
      </div>
    </div>
  );
}
