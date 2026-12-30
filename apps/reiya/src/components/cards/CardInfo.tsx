import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import type { MouseEvent } from "react";
import { RouterLink } from "@shikanime-studio/design/router";
import { CardMaker } from "./CardMaker";
import { CardRating } from "./CardRating";

export interface CardInfoProps {
  card: Card;
  onOpen?: ((event: MouseEvent) => void) | undefined;
}

/** What it is, who made it, and what others think of it. */
export function CardInfo({
  card: { title, href, artist, rating, reviewCount },
  onOpen,
}: CardInfoProps) {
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

      <div className="flex items-center justify-between">
        <CardMaker artist={artist} />
        {reviewCount > 0 && (
          <CardRating rating={rating} reviewCount={reviewCount} />
        )}
      </div>
    </div>
  );
}
