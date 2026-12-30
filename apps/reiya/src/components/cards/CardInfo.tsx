import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import type { MouseEvent } from "react";
import { RouterLink } from "@shikanime-studio/design/router";
import { CardMaker } from "./CardMaker";

export interface CardInfoProps {
  card: Card;
  onOpen?: ((event: MouseEvent) => void) | undefined;
}

/** What it is and who made it. */
export function CardInfo({
  card: { title, href, artist },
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

      <CardMaker artist={artist} />
    </div>
  );
}
