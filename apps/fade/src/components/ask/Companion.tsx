import type { Data } from "effect";
import type { Companion as State } from "../../lib/ask/companion";
import { Button } from "@astryxdesign/core/Button";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioSetting } from "@shikanime-studio/design/settings";
import { useIsTouchOnly } from "../../hooks/useIsTouchOnly";
import { useWords } from "../../i18n/messages";
import {
  keptAtom,
  letLookAtom,
  useCompanionAtom,
} from "../../lib/ask/accounts";
import { companionAtom } from "../../lib/ask/companion";
import { wordOf } from "../../lib/ask/companion-words";
import { assistants } from "../../lib/ask/makers";
import { StartCommand } from "./StartCommand";

/** How to start it, or who is there and what they may see. */
const belowOf = (companion: State) => {
  if (companion._tag === "Away") return <StartCommand />;
  return companion._tag === "Here" && <WhoIsThere {...companion} />;
};

/** The program that lets Codex or Claude answer, if the person has one. */
export function Companion() {
  const t = useWords();
  const companion = useAtomValue(companionAtom);
  const change = useAtomSet(useCompanionAtom);
  const isOnPhone = useIsTouchOnly();
  const isTooEarly = companion._tag === "SignedOut";
  const isOff = isTooEarly || companion._tag === "Off";
  return (
    <StudioSetting
      below={belowOf(companion)}
      hint={
        <span role="status">
          {t(isOnPhone ? "ask.companion.phone" : wordOf(companion))}
        </span>
      }
      name={t("ask.companion")}
    >
      <Button
        isDisabled={isOnPhone || isTooEarly}
        label={t(isOff ? "ask.companion.connect" : "ask.companion.disconnect")}
        onClick={() => change(isOff ? "on" : "off")}
        size="sm"
        variant="secondary"
      />
    </StudioSetting>
  );
}

function WhoIsThere({
  assistants: found,
}: Data.TaggedEnum.Value<State, "Here">) {
  return (
    <div className="flex flex-col items-start gap-1">
      {found.map(({ id, state }) =>
        state === "ready" ? (
          <MayLook key={id} id={id} />
        ) : (
          <Missing key={id} id={id} />
        ),
      )}
    </div>
  );
}

interface OfAssistant {
  id: keyof typeof assistants;
}

function MayLook({ id }: OfAssistant) {
  const t = useWords();
  const looks = useAtomValue(keptAtom).lookers?.includes(id) ?? false;
  const letLook = useAtomSet(letLookAtom);
  return (
    <Switch
      label={t("ai.look", { provider: assistants[id].name })}
      onChange={(isOn) => letLook({ provider: id, may: isOn ? "look" : "ask" })}
      value={looks}
    />
  );
}

function Missing({ id }: OfAssistant) {
  const t = useWords();
  return (
    <Text type="supporting">
      {`${assistants[id].name}: ${t("ask.companion.notInstalled")}`}
    </Text>
  );
}
