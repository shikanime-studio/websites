import type { Card as CardData } from "@shikanime-studio/reiya-sdk/contract";
import type { MouseEvent } from "react";
import { isOffered } from "../../lib/card";
import { Card } from "../cards/Card";
import { CardBookmark } from "../cards/CardBookmark";
import { CardCarousel } from "../cards/CardCarousel";
import { CardInfo } from "../cards/CardInfo";
import { CardStatus } from "../cards/CardStatus";

export interface OpenableCardProps {
  card: CardData;
  /** Opens it over the page. Left out, its link leads to it. */
  onOpen?: ((event: MouseEvent) => void) | undefined;
}

/** Something to order, with each of its pictures. */
export function ItemCard({ card, onOpen }: OpenableCardProps) {
  return (
    <Card>
      <CardCarousel card={card} onOpen={onOpen}>
        {isOffered(card) && <CardStatus status={card.status} />}
        <CardBookmark />
      </CardCarousel>
      <CardInfo card={card} onOpen={onOpen} />
    </Card>
  );
}
