import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import { StudioPicture } from "@shikanime-studio/design";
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
    <StudioPicture
      src={image.src}
      alt={t("gallery.image", { title, number })}
      width={image.width}
      height={image.height}
      className="h-full w-full object-contain"
    />
  );
}
