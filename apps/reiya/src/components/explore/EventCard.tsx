import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import { Image } from "@unpic/react";
import { useArtistName } from "../../hooks/useArtistName";

/** A convention: its picture, its first day and who runs it. */
export function EventCard({
  event: { artist, href, images, startsAt, title },
}: {
  event: Card;
}) {
  const artistName = useArtistName();
  const day = new Intl.DateTimeFormat(formattingTag[useLanguage()], {
    month: "short",
    day: "numeric",
    // The same day on the server and in every browser.
    timeZone: "UTC",
  });
  const [image] = images;

  return (
    <RouterLink
      href={href}
      className="group flex cursor-pointer flex-col gap-1"
    >
      {image ? (
        <div className="relative aspect-square overflow-hidden bg-surface">
          <Image
            src={image.src}
            width={image.width}
            height={image.height}
            layout="constrained"
            className="h-full w-full object-cover transition duration-(--studio-motion-arrive) group-hover:scale-105"
            alt={title}
          />
          <div className="absolute top-2 left-2 bg-body/90 p-1">
            <div className="h-4 w-4 rounded-full bg-error"></div>
          </div>
        </div>
      ) : null}
      <div className="flex items-center gap-1">
        <span className="text-xs text-secondary">
          {startsAt && day.format(new Date(startsAt))}
        </span>
      </div>
      <h4 className="truncate text-sm font-semibold text-primary">{title}</h4>
      <div className="text-xs font-semibold text-primary">
        {artistName(artist)}
      </div>
    </RouterLink>
  );
}
