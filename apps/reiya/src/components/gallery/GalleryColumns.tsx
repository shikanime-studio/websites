import type { ReactNode } from "react";
import { galleryColumns, galleryItem } from "../../lib/gallery";

export function GalleryColumns({ children }: { children?: ReactNode }) {
  return <div className={galleryColumns}>{children}</div>;
}

export function GalleryItem({ children }: { children: ReactNode }) {
  return <div className={galleryItem}>{children}</div>;
}
