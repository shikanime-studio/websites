import type { SortieDetail } from "../../lib/types";
import { Banner } from "@astryxdesign/core/Banner";
import { useLocale } from "@astryxdesign/core/i18n";
import { StudioPanel } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { formatTimestamp } from "../../lib/format";
import { UploadPhotos } from "./UploadPhotos";

/** The photos that Sorties keeps. The photographer adds to them. */
export function ShootPhotos({ sortie }: { sortie: SortieDetail }) {
  const t = useWords();
  const lang = useLocale();
  const { photos } = sortie;
  return (
    <StudioPanel
      aside={<span className="studio-label">{photos.length}</span>}
      label={t("detail.photos")}
    >
      {sortie.deliveryReadyAt ? (
        <Banner status="success" title={t("detail.deliveryReady")} />
      ) : null}
      {photos.length === 0 ? (
        <p className="text-secondary text-sm">{t("detail.noPhotos")}</p>
      ) : (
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
      )}
      {sortie.isPhotographer ? <UploadPhotos sortieId={sortie.id} /> : null}
    </StudioPanel>
  );
}
