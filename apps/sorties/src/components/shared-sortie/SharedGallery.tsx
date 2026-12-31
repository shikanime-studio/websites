import type { SharedSortie } from "../../lib/types";
import { StudioPanel, StudioPicture } from "@shikanime-studio/design";
import { Images } from "lucide-react";
import { useWords } from "../../i18n/messages";

/** The photos from when Sorties kept some itself. New ones are files. */
export function SharedGallery({ sortie }: { sortie: SharedSortie }) {
  const t = useWords();
  const { photos, shareToken } = sortie;
  if (photos.length === 0) return null;
  return (
    <StudioPanel
      icon={<Images />}
      aside={<span className="studio-label">{photos.length}</span>}
      label={t("detail.photos")}
    >
      <div className="grid grid-cols-2 gap-px sm:grid-cols-3">
        {photos.map(({ id }, at) => {
          const src = `/api/share/${shareToken}/photos/${id}`;
          return (
            // The photo itself, which is still of this app.
            // eslint-disable-next-line studio/leaving-marker
            <a href={src} key={id} rel="noopener noreferrer" target="_blank">
              <StudioPicture
                alt={t("detail.photoAlt", { number: at + 1 })}
                className="aspect-[4/5] w-full object-cover"
                loading="lazy"
                src={src}
              />
            </a>
          );
        })}
      </div>
    </StudioPanel>
  );
}
