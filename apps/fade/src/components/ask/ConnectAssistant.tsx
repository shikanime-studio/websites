import type { Messages } from "@shikanime-studio/companion";
import { Button } from "@astryxdesign/core/Button";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { chooseModelAtom, useCompanionAtom } from "../../lib/ask/accounts";
import { companionAtom } from "../../lib/ask/companion";
import { wordOf } from "../../lib/ask/companion-words";
import { assistants } from "../../lib/ask/makers";
import { StartCommand } from "./StartCommand";

/** Below the chat's first line: a way to the steps, for who has a model. */
export function OfferAssistant() {
  const t = useWords();
  const isNew = useAtomValue(companionAtom)._tag === "Off";
  const [isOpen, setIsOpen] = useState(false);
  if (isOpen) return <ConnectAssistant />;
  return (
    isNew && (
      <Button
        label={t("ask.companion.title")}
        onClick={() => setIsOpen(true)}
        size="sm"
        variant="ghost"
      />
    )
  );
}

/** How Codex or Claude of this computer come to answer, step by step. */
export function ConnectAssistant() {
  const t = useWords();
  return (
    <section
      aria-label={t("ask.companion.title")}
      className="flex flex-col gap-2"
    >
      <h3 className="studio-label m-0">{t("ask.companion.title")}</h3>
      <NextStep />
    </section>
  );
}

function NextStep() {
  const t = useWords();
  const companion = useAtomValue(companionAtom);
  if (companion._tag === "Off") return <FirstSteps />;
  return (
    <>
      <div role="status">
        <Text display="block" type="supporting">
          {t(wordOf(companion))}
        </Text>
      </div>
      {companion._tag === "Away" && <StartCommand />}
      {companion._tag === "Here" &&
        companion.assistants.map((found) => (
          <UseAssistant key={found.id} {...found} />
        ))}
    </>
  );
}

/** To start the program, and then to let Fade look for it. */
function FirstSteps() {
  const t = useWords();
  const connect = useAtomSet(useCompanionAtom);
  return (
    <>
      <Text display="block" type="supporting">
        {t("ask.companion.steps")}
      </Text>
      <StartCommand
        next={
          <>
            <Button
              label={t("ask.companion.connect")}
              onClick={() => connect("on")}
              size="sm"
              variant="primary"
            />
            <Link
              className="inline-flex min-h-10 items-center"
              href="/guide/ask#use-codex-or-claude-on-your-computer"
              type="supporting"
            >
              {t("ask.companion.help")}
            </Link>
          </>
        }
      />
    </>
  );
}

function UseAssistant({ id, state }: Messages.Found) {
  const t = useWords();
  const choose = useAtomSet(chooseModelAtom);
  const { name } = assistants[id];
  return state === "ready" ? (
    <div>
      <Button
        label={t("ask.companion.use", { assistant: name })}
        onClick={() => choose({ provider: id })}
        size="sm"
        variant="secondary"
      />
    </div>
  ) : (
    <Text type="supporting">
      {`${name}: ${t("ask.companion.notInstalled")}`}
    </Text>
  );
}
