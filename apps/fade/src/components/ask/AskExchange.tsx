import type { Ended, Ending, Exchange, Part } from "../../lib/ask/chat";
import {
  ChatMessage,
  ChatMessageBubble,
  ChatSystemMessage,
} from "@astryxdesign/core/Chat";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { Thumbnail } from "@astryxdesign/core/Thumbnail";
import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { addressOf } from "../../lib/ask/added-pictures";
import { wantsToLookAtom } from "../../lib/ask/looking";
import { offersAtom } from "../../lib/ask/offers";
import { askingInAskAtom } from "../../lib/live/live-asking";
import { AskOffer } from "./AskOffer";
import { AskStep } from "./AskStep";
import { AskUndo } from "./AskUndo";

const keyOf = (part: Part) =>
  part._tag === "Words" ? `words-${part.message}` : `step-${part.id}`;

/** With its own lines, and a long word cut rather than the chat widened. */
const SaidWords = ({ text }: { text: string }) => (
  <div className="break-words whitespace-pre-wrap">
    <Text>{text}</Text>
  </div>
);

interface AskExchangeProps {
  exchange: Exchange;
  /** Whether the assistant knows nothing of what stands above. */
  isForgotten: boolean;
}

/** What the person said, and what the assistant said and did then. */
export function AskExchange({ exchange, isForgotten }: AskExchangeProps) {
  const t = useWords();
  const offers = useAtomValue(offersAtom).filter(
    (offer) => offer.exchange === exchange.id,
  );
  return (
    <>
      {isForgotten && exchange.talk !== "" && (
        <ChatSystemMessage variant="divider">
          {t("ask.forgotten")}
        </ChatSystemMessage>
      )}
      <Asked exchange={exchange} />
      <ChatMessage sender="assistant">
        <ChatMessageBubble variant="ghost">
          <div className="flex flex-col items-start gap-1">
            {exchange.parts.map((part) => (
              <PartOf key={keyOf(part)} exchange={exchange} part={part} />
            ))}
            {offers.map((offer) => (
              <AskOffer key={offer.id} offer={offer} />
            ))}
            {exchange._tag === "Working" ? (
              <WorkingOnIt />
            ) : (
              <HowItEnded ended={exchange} hasMade={offers.length > 0} />
            )}
          </div>
        </ChatMessageBubble>
      </ChatMessage>
    </>
  );
}

function Asked({ exchange: { text, added } }: { exchange: Exchange }) {
  return (
    <ChatMessage sender="user">
      <ChatMessageBubble>
        <div className="flex flex-col gap-2">
          {added.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {added.map(({ id, name, picture }) => (
                <Thumbnail key={id} label={name} src={addressOf(picture)} />
              ))}
            </div>
          )}
          <SaidWords text={text} />
        </div>
      </ChatMessageBubble>
    </ChatMessage>
  );
}

function PartOf({ part, exchange }: { part: Part; exchange: Exchange }) {
  if (part._tag === "Words") return <SaidWords text={part.text.trim()} />;
  // The model tries again by itself after a step that was refused.
  if (part.state === "refused") return null;
  return <AskStep photo={exchange.photo} step={part} />;
}

function WorkingOnIt() {
  const t = useWords();
  // Then it is the person's turn.
  const isLooking = useAtomValue(wantsToLookAtom) !== null;
  const isAsking = useAtomValue(askingInAskAtom) !== null;
  const isWaiting = isLooking || isAsking;
  return (
    <div className="flex items-center gap-2" role="status">
      {!isWaiting && (
        <>
          <Spinner size="sm" />
          <Text type="supporting">{t("ask.working")}</Text>
        </>
      )}
    </div>
  );
}

const wordsOf = (ending: Exclude<Ending, "done">) =>
  // The chat itself may be what is too long.
  ending === "tooLong" ? "ask.outgrown" : (`ask.ended.${ending}` as const);

interface HowItEndedProps {
  ended: Ended;
  /** Whether it made something instead of an edit. */
  hasMade: boolean;
}

function HowItEnded({ ended, hasMade }: HowItEndedProps) {
  const t = useWords();
  const { ending, touched } = ended;
  const isSame = touched.length === 0;
  return (
    <>
      <div role="status">
        <Text type="supporting">
          {/* What it says of itself may be wrong, so Fade says what it did. */}
          {ending === "done"
            ? isSame && !hasMade && t("ask.nothing")
            : t(wordsOf(ending))}
        </Text>
      </div>
      {!isSame && <AskUndo ended={ended} />}
    </>
  );
}
