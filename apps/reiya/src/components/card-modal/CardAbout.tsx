import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import { StudioLeavingLink } from "@shikanime-studio/design";
import { useArtistName } from "../../hooks/useArtistName";
import { useWords } from "../../i18n/messages";

/** What it is and what it is from, and who says so. */
export function CardAbout({ card }: { card: Card }) {
  const t = useWords();
  const from = useArtistName()(card.artist);

  return (
    <div className="flex flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-6 pt-2 pb-8 md:px-8">
      <div className="flex flex-col gap-2">
        <p className="text-sm text-secondary">{from}</p>
        <h2 className="studio-heading text-3xl">{card.title}</h2>
      </div>
      {card.about && (
        <p className="leading-relaxed text-secondary">{card.about}</p>
      )}
      {card.source && (
        <p className="border-t border-border pt-4 text-sm text-secondary">
          {t("card.source")}{" "}
          <StudioLeavingLink
            className="text-accent hover:underline"
            href={card.source.url}
            target="_blank"
          >
            {card.source.name}
          </StudioLeavingLink>
          {", "}
          <StudioLeavingLink
            className="text-accent hover:underline"
            href={card.source.licenseUrl}
            target="_blank"
          >
            {card.source.licenseName}
          </StudioLeavingLink>
        </p>
      )}
    </div>
  );
}
