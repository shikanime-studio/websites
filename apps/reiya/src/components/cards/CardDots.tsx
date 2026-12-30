import type { Card } from "@shikanime-studio/reiya-sdk/contract";

interface CardDotsProps {
  images: Card["images"];
  current: number;
}

/** A dot for each picture, the one that shows larger. */
export function CardDots({ images, current }: CardDotsProps) {
  return (
    <div className="absolute right-0 bottom-3 left-0 z-20 flex justify-center gap-1.5">
      {images.map((image, index) => (
        <div
          key={image.src}
          className={`h-1.5 w-1.5 rounded-full transition-all ${
            index === current ? "scale-110 bg-body" : "bg-body/50"
          }`}
        />
      ))}
    </div>
  );
}
