import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import { StudioPicture } from "@shikanime-studio/design";
import { useArtistName } from "../../hooks/useArtistName";

/** Who made it. */
export function CardMaker({ artist }: Pick<Card, "artist">) {
  const name = useArtistName()(artist);
  return (
    <div className="flex items-center gap-2">
      <div className="relative">
        <StudioPicture
          src={artist.avatar.src}
          width={artist.avatar.width}
          height={artist.avatar.height}
          alt={name}
          className="h-5 w-5 overflow-hidden rounded-full ring-1 ring-border"
        />
      </div>
      <span className="max-w-25 truncate text-sm font-medium text-secondary">
        {name}
      </span>
    </div>
  );
}
