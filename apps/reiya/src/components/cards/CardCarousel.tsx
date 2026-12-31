import type { CarouselHandle } from "@astryxdesign/core/Carousel";
import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import type { MouseEvent, ReactNode, RefObject, UIEvent } from "react";
import { Carousel } from "@astryxdesign/core/Carousel";
import { RouterLink } from "@shikanime-studio/design/router";
import * as stylex from "@stylexjs/stylex";
import { useRef, useState } from "react";
import { CardArrows } from "./CardArrows";
import { CardDots } from "./CardDots";
import { CardPicture } from "./CardPicture";
import { NoPicture } from "./NoPicture";

const styles = stylex.create({
  pictures: { height: "100%", position: "relative", width: "100%", zIndex: 10 },
});

export interface CardPicturesProps {
  card: Pick<Card, "title" | "href" | "images">;
  /** What lies over the pictures. */
  children?: ReactNode;
  onOpen?: ((event: MouseEvent) => void) | undefined;
}

/** The picture on show, whether a key or a swipe led there. */
function useCurrent(count: number) {
  const [current, setCurrent] = useState(0);
  const carouselRef = useRef<CarouselHandle>(null);

  /** Past the last comes the first again. */
  const step = (by: 1 | -1) => {
    const next = (current + by + count) % count;
    carouselRef.current?.scrollTo(next);
    setCurrent(next);
  };

  /** A swipe goes to another picture without a word to the carousel. */
  const follow = ({ target }: UIEvent) => {
    if (!(target instanceof HTMLElement) || target.clientWidth === 0) return;
    const shown = Math.round(target.scrollLeft / target.clientWidth);
    setCurrent(Math.min(shown, Math.max(count - 1, 0)));
  };

  return { carouselRef, current, follow, step };
}

/** Every picture of a card, one at a time. */
export function CardCarousel({
  card: { title, href, images },
  children,
  onOpen,
}: CardPicturesProps) {
  const { carouselRef, current, follow, step } = useCurrent(images.length);
  return (
    <div
      className="group relative aspect-video w-full overflow-hidden bg-surface [container-type:size]"
      onScrollCapture={follow}
    >
      <RouterLink
        href={href}
        className="relative block h-full w-full"
        {...(onOpen && { onClick: onOpen })}
      >
        {images.length === 0 ? (
          <NoPicture title={title} className="h-full" />
        ) : (
          <Pictures carousel={carouselRef} images={images} title={title} />
        )}
      </RouterLink>

      {children}

      {images.length > 1 && (
        <>
          <CardArrows onStep={step} />
          <CardDots images={images} current={current} />
        </>
      )}
    </div>
  );
}

function Pictures({
  carousel,
  images,
  title,
}: Pick<Card, "images" | "title"> & {
  carousel: RefObject<CarouselHandle | null>;
}) {
  return (
    <Carousel
      hasSnap
      hasLoop
      hasButtons={false}
      hasEdgeFade={false}
      aria-label={title}
      handleRef={carousel}
      xstyle={styles.pictures}
    >
      {images.map((image, index) => (
        // As large as the card, also before its picture is there.
        <div key={image.src} className="h-[100cqh] w-[100cqw]">
          <CardPicture title={title} image={image} number={index + 1} />
        </div>
      ))}
    </Carousel>
  );
}
