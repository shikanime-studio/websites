import { Image } from "@unpic/react";

interface NoPictureProps {
  title: string;
  width: number;
  height: number;
  className: string;
}

/** Stands in for the picture of a card that has none: its title. */
export function NoPicture({ title, width, height, className }: NoPictureProps) {
  return (
    <Image
      src={`https://placehold.co/${width}x${height}/ffe4e6/be123c?text=${encodeURIComponent(title)}`}
      alt={title}
      width={width}
      height={height}
      className={className}
    />
  );
}
