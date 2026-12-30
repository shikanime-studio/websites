import type { SortieDetail } from "../../lib/types";
import { useLocale } from "@astryxdesign/core/i18n";
import { StudioPanel } from "@shikanime-studio/design";
import { Images } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { formatTimestamp } from "../../lib/format";

/** The photos from when Sorties kept some itself. New ones are files. */
export function ShootPhotos({ sortie }: { sortie: SortieDetail }) {
  const t = useWords();
  const lang = useLocale();
  const { photos } = sortie;
  return (
    <StudioPanel
      icon={<Images />}
      aside={<span className="studio-label">{photos.length}</span>}
      label={t("detail.photos")}
    >
      <div className="grid grid-cols-2 gap-px sm:grid-cols-3">
        {photos.map((photo) => (
          <figure key={photo.id}>
            <img
              alt={t("detail.photoAlt", { id: String(photo.id) })}
              className="aspect-square w-full object-cover"
              loading="lazy"
              src={`/api/sorties/${String(sortie.id)}/photos/${String(photo.id)}`}
            />
            <figcaption className="text-secondary py-1.5 text-xs">
              {formatTimestamp(photo.createdAt, lang)}
            </figcaption>
          </figure>
        ))}
      </div>
    </StudioPanel>
  );
}
