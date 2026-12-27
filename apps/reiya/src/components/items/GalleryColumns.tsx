import type { ReactNode } from "react";

/** Cards of any height, in one column on a phone and up to four. */
export function GalleryColumns({ children }: { children?: ReactNode }) {
  return (
    <div className="columns-1 gap-3 sm:columns-2 lg:columns-4">{children}</div>
  );
}

export function GalleryItem({ children }: { children: ReactNode }) {
  return <div className="mb-4 break-inside-avoid">{children}</div>;
}
