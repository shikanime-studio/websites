import type { OpenableCardProps } from "./ItemCard";
import { Card } from "../cards/Card";
import { CardCover } from "../cards/CardCover";
import { CardInfo } from "../cards/CardInfo";

/** A piece an artist is proud of, by its first picture. */
export function ShowcaseCard({ card, onOpen }: OpenableCardProps) {
  return (
    <Card>
      <CardCover card={card} onOpen={onOpen} />
      <CardInfo card={card} onOpen={onOpen} />
    </Card>
  );
}
