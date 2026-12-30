import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import { Image } from "@unpic/react";
import { useWords } from "../../i18n/messages";

interface CardPictureProps {
  title: string;
  image: Card["images"][number];
  /** Which one it is, from one. */
  number: number;
}

/** One of the pictures of a card, whole. */
export function CardPicture({ title, image, number }: CardPictureProps) {
  const t = useWords();
  return (
    <Image
      src={image.src}
      alt={t("gallery.image", { title, number })}
      width={image.width}
      height={image.height}
      layout="constrained"
      className="h-full w-full object-contain"
    />
  );
}
