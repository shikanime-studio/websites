import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import { StudioStatus } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";

const WORDS = {
  OPEN: { light: "on", word: "card.available" },
  CLOSED: { light: "off", word: "card.soldOut" },
  WAITLIST: { light: "off", word: "card.waitlist" },
} as const;

/** Whether a piece can be had, over its picture. */
export function CardStatus({ status }: Pick<Card, "status">) {
  const t = useWords();
  if (status === undefined) return null;
  const { light, word } = WORDS[status];
  return (
    <div className="bg-body text-primary absolute top-2 left-2 z-20 px-2 py-1">
      <StudioStatus light={light}>{t(word)}</StudioStatus>
    </div>
  );
}
