import { StudioCardsLoading } from "@shikanime-studio/design";
import { galleryColumns, galleryItem } from "../../lib/gallery";

/** As many as fill the first screen, in up to five columns. */
const Cards = 10;

/** The outline of a gallery. */
export function GalleryLoading() {
  return (
    <StudioCardsLoading
      cardClassName={galleryItem}
      className={galleryColumns}
      count={Cards}
      ratio="16 / 9"
    />
  );
}
