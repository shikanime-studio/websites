import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import type { MouseEvent, ReactNode } from "react";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { RouterLink } from "@shikanime-studio/design/router";
import { Files } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { CardPicture } from "./CardPicture";
import { NoPicture } from "./NoPicture";

interface CardCoverProps {
  card: Pick<Card, "title" | "href" | "images">;
  /** What lies over the picture. */
  children?: ReactNode;
  onOpen?: ((event: MouseEvent) => void) | undefined;
}

/** The first picture of a card as tall as it is, and how many there are. */
export function CardCover({
  card: { title, href, images },
  children,
  onOpen,
}: CardCoverProps) {
  const [first] = images;
  return (
    <div className="group relative w-full overflow-hidden bg-surface">
      <RouterLink
        href={href}
        className="relative block w-full"
        {...(onOpen && { onClick: onOpen })}
      >
        <div className="relative z-10">
          {first ? (
            <CardPicture title={title} image={first} number={1} />
          ) : (
            <NoPicture title={title} className="aspect-3/2" />
          )}
          {images.length > 1 && <Count of={images.length} />}
        </div>
      </RouterLink>
      {children}
    </div>
  );
}

function Count({ of }: { of: number }) {
  const t = useWords();
  const words = t("card.pictures", { count: of });
  return (
    <Tooltip content={words}>
      <div
        aria-label={words}
        className="absolute right-2 bottom-2 z-20 flex items-center gap-1.5 bg-body px-2 py-1 text-xs font-semibold text-primary"
        role="img"
      >
        <Files aria-hidden className="h-3 w-3" />
        <span>{of}</span>
      </div>
    </Tooltip>
  );
}
