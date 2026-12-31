import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import { StudioIconButton, StudioPicture } from "@shikanime-studio/design";
import { ArrowUp } from "lucide-react";
import { useRef, useState } from "react";
import { useWords } from "../../i18n/messages";
import { NoPicture } from "../cards/NoPicture";

/** How far down it is worth a button to go back up. */
const FAR = 200;

/** Every picture under the one before, with a way back to the first. */
export function CardPictures({
  card: { title, images },
}: {
  card: Pick<Card, "title" | "images">;
}) {
  const t = useWords();
  const [isFar, setIsFar] = useState(false);
  const picturesRef = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={picturesRef}
      onScroll={(event) => setIsFar(event.currentTarget.scrollTop > FAR)}
      className="scrollbar-hide relative flex h-2/5 w-full shrink-0 flex-col overflow-y-auto overscroll-contain bg-surface md:h-auto md:w-[60%]"
    >
      <div className="flex flex-col gap-4 p-4 md:p-8">
        {images.length === 0 && (
          <NoPicture title={title} className="aspect-3/2" />
        )}
        {images.map((image) => (
          <WholePicture key={image.src} image={image} title={title} />
        ))}
      </div>

      <div
        className={`absolute right-6 bottom-6 z-30 transition duration-(--duration-medium-min) ${
          isFar
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-10 opacity-0"
        }`}
      >
        <StudioIconButton
          icon={<ArrowUp className="h-5 w-5" />}
          isDisabled={!isFar}
          label={t("card.top")}
          onClick={() =>
            picturesRef.current?.scrollTo({ top: 0, behavior: "smooth" })
          }
          variant="secondary"
        />
      </div>
    </div>
  );
}

function WholePicture({
  image: { src, width, height },
  title,
}: {
  image: Card["images"][number];
  title: string;
}) {
  return (
    <div className="relative w-full overflow-hidden bg-body">
      <StudioPicture
        src={src}
        width={width}
        height={height}
        alt={title}
        className="h-auto w-full object-contain"
      />
    </div>
  );
}
