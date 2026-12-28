import type { Card } from "../../rpc/contract";
import { Image } from "@unpic/react";
import { CircleCheck } from "lucide-react";
import { useArtistName } from "../../hooks/useArtistName";

/** Who made it, with their level where they have one. */
export function CardMaker({ artist }: Pick<Card, "artist">) {
  const name = useArtistName()(artist);
  return (
    <div className="flex items-center gap-2">
      <div className="relative">
        <Image
          src={artist.avatar.src}
          width={artist.avatar.width}
          height={artist.avatar.height}
          alt={name}
          layout="constrained"
          className="h-5 w-5 overflow-hidden rounded-full ring-1 ring-border"
        />
      </div>
      <span className="max-w-25 truncate text-sm font-medium text-secondary">
        {name}
      </span>
      {artist.verified && <CircleCheck className="text-accent h-3.5 w-3.5" />}
      {artist.level && (
        <span className="flex h-4 w-4 items-center justify-center border-border text-secondary border font-mono text-xs">
          {artist.level}
        </span>
      )}
    </div>
  );
}
