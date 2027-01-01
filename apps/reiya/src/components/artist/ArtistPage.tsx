import type { ArtistType } from "@shikanime-studio/reiya-sdk/contract";
import {
  PageShell,
  StudioAvatar,
  StudioLeavingLink,
  StudioPath,
  StudioPicture,
} from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { ConventionLines } from "../convention/ConventionLines";
import { MerchSection } from "../gallery/MerchSection";
import { ShareLink } from "../item/ShareLink";

/** An artist or a circle: who they are, where to meet them, what they make. */
export function ArtistPage({ artist }: { artist: ArtistType }) {
  const t = useWords();
  const { conventions, cover, description, links, merch, name } = artist;
  return (
    <>
      <StudioPath
        current={name}
        levels={[{ href: "/explore", label: t("nav.explore") }]}
      />
      <PageShell>
        {cover && (
          <StudioPicture
            alt=""
            className="h-32 w-full object-cover sm:h-48"
            height={cover.height}
            src={cover.src}
            width={cover.width}
          />
        )}
        <div className="flex max-w-2xl flex-col gap-5">
          <ArtistName artist={artist} />
          {description && <p className="leading-relaxed">{description}</p>}
          <ArtistLinks links={links} />
          <ConventionLines
            conventions={conventions}
            title={t("artist.conventions")}
          />
        </div>
        <MerchSection cards={merch} title={t("kind.merchs")} />
      </PageShell>
    </>
  );
}

function ArtistName({ artist: { avatar, id, name } }: { artist: ArtistType }) {
  return (
    <header className="flex flex-wrap items-center gap-4">
      <StudioAvatar name={name} size="lg" src={avatar?.src} />
      <h1 className="studio-heading min-w-0 flex-1 text-3xl break-words">
        {name}
      </h1>
      <ShareLink path={`/artists/${id}`} title={name} />
    </header>
  );
}

/** Their pages elsewhere, such as the shop where they sell. */
function ArtistLinks({ links }: Pick<ArtistType, "links">) {
  const t = useWords();
  if (links.length === 0) return null;
  return (
    <ul aria-label={t("artist.links")} className="flex flex-wrap gap-2">
      {links.map((link) => (
        <li key={link}>
          <StudioLeavingLink
            className="border-border hover:border-primary flex min-h-10 items-center border px-3 text-sm transition-colors"
            href={link}
            target="_blank"
          >
            {new URL(link).hostname}
          </StudioLeavingLink>
        </li>
      ))}
    </ul>
  );
}
