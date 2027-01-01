import type { Card as CardData } from "@shikanime-studio/reiya-sdk/contract";
import type { MouseEvent } from "react";
import { Card } from "../cards/Card";
import { CardCover } from "../cards/CardCover";
import { CardInfo } from "../cards/CardInfo";
import { CardStatus } from "../cards/CardStatus";

export interface OpenableCardProps {
  card: CardData;
  /** Opens it over the page. Left out, its link leads to it. */
  onOpen?: ((event: MouseEvent) => void) | undefined;
}

/** Anything that Reiya knows, by its first picture. */
export function ItemCard({ card, onOpen }: OpenableCardProps) {
  return (
    <Card>
      <CardCover card={card} onOpen={onOpen}>
        <CardStatus status={card.status} />
      </CardCover>
      <CardInfo card={card} onOpen={onOpen} />
    </Card>
  );
}
