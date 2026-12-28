import type { Card } from "../../rpc/contract";
import { Image } from "@unpic/react";
import { CheckCircle } from "lucide-react";
import { useArtistName } from "../../hooks/useArtistName";

const RE_WHITESPACE = /\s/g;

/** Who makes it, by face, name and handle. */
export function CardArtist({ artist }: Pick<Card, "artist">) {
  const name = useArtistName()(artist);
  return (
    <div className="flex items-center gap-3 border border-border bg-surface p-4">
      <Image
        src={artist.avatar.src}
        width={48}
        height={48}
        alt={name}
        layout="constrained"
        className="h-12 w-12 rounded-full ring-2 ring-body"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1 font-semibold text-primary">
          <span className="truncate">{name}</span>
          {artist.verified && (
            <CheckCircle className="text-accent h-3 w-3 shrink-0" />
          )}
        </div>
        <div className="truncate text-sm text-secondary">
          @{name.replace(RE_WHITESPACE, "").toLowerCase()}
        </div>
      </div>
    </div>
  );
}
