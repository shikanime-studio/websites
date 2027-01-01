import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import type { MouseEvent } from "react";
import { RouterLink } from "@shikanime-studio/design/router";
import { CardFacts } from "./CardFacts";
import { CardMaker } from "./CardMaker";

interface CardInfoProps {
  card: Card;
  onOpen?: ((event: MouseEvent) => void) | undefined;
}

/** What it is, who made it, and what else helps to choose. */
export function CardInfo({ card, onOpen }: CardInfoProps) {
  const { title, href, artist } = card;
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-primary truncate text-[15px] leading-tight font-semibold">
        <RouterLink
          href={href}
          className="hover:underline"
          {...(onOpen && { onClick: onOpen })}
        >
          {title}
        </RouterLink>
      </h3>

      <CardMaker artist={artist} />
      <CardFacts card={card} />
    </div>
  );
}
