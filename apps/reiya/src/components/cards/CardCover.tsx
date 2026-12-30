import type { CardPicturesProps } from "./CardCarousel";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { RouterLink } from "@shikanime-studio/design/router";
import { Files } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { CardPicture } from "./CardPicture";
import { NoPicture } from "./NoPicture";

/** The first picture of a card as tall as it is, and how many there are. */
export function CardCover({
  card: { title, href, images },
  children,
  onOpen,
}: CardPicturesProps) {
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
            <NoPicture
              title={title}
              width={600}
              height={400}
              className="h-auto w-full"
            />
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
        className="absolute top-2 right-2 z-20 flex items-center gap-1.5 bg-overlay px-2 py-1 text-xs font-semibold text-body backdrop-blur-sm"
        role="img"
      >
        <Files aria-hidden className="h-3 w-3" />
        <span>{of}</span>
      </div>
    </Tooltip>
  );
}
