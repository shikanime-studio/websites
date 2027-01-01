import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import { StudioAvatar } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { useArtistName } from "../../hooks/useArtistName";

/** Who makes a piece, which leads to all they make. */
export function ItemMaker({ artist }: Pick<Card, "artist">) {
  const name = useArtistName()(artist);
  const shown = (
    <>
      <StudioAvatar name={name} size="md" src={artist.avatar.src} />
      <span className="truncate font-semibold">{name}</span>
    </>
  );
  const look = "border-border flex items-center gap-3 border p-3";
  return artist.href ? (
    <RouterLink
      className={`${look} hover:border-primary transition-colors`}
      href={artist.href}
    >
      {shown}
    </RouterLink>
  ) : (
    <div className={look}>{shown}</div>
  );
}
