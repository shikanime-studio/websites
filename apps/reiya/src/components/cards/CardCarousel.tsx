import type { CarouselHandle } from "@astryxdesign/core/Carousel";
import type { MouseEvent, ReactNode, UIEvent } from "react";
import type { Card } from "../../rpc/contract";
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

/** Every picture of a card, one at a time. */
export function CardCarousel({
  card: { title, href, images },
  children,
  onOpen,
}: CardPicturesProps) {
  const [current, setCurrent] = useState(0);
  const carouselRef = useRef<CarouselHandle>(null);

  /** Past the last comes the first again. */
  const step = (by: 1 | -1) => {
    const next = (current + by + images.length) % images.length;
    carouselRef.current?.scrollTo(next);
    setCurrent(next);
  };

  /** A swipe goes to another picture without a word to the carousel. */
  const follow = ({ target }: UIEvent) => {
    if (!(target instanceof HTMLElement) || target.clientWidth === 0) return;
    const shown = Math.round(target.scrollLeft / target.clientWidth);
    setCurrent(Math.min(shown, Math.max(images.length - 1, 0)));
  };

  return (
    <div
      className="group relative aspect-video w-full overflow-hidden bg-surface"
      onScrollCapture={follow}
    >
      <RouterLink
        href={href}
        className="relative block h-full w-full"
        {...(onOpen && { onClick: onOpen })}
      >
        <Carousel
          hasSnap
          hasLoop
          hasButtons={false}
          hasEdgeFade={false}
          aria-label={title}
          handleRef={carouselRef}
          xstyle={styles.pictures}
        >
          {images.length > 0 ? (
            images.map((image, index) => (
              <div key={image.src} className="h-full w-full">
                <CardPicture title={title} image={image} number={index + 1} />
              </div>
            ))
          ) : (
            <div className="h-full w-full">
              <NoPicture
                title={title}
                width={600}
                height={800}
                className="h-full w-full object-contain"
              />
            </div>
          )}
        </Carousel>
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
