import type { ReactNode } from "react";

/** Cards of any height, in two columns on a phone and up to five. */
export function GalleryColumns({ children }: { children?: ReactNode }) {
  return (
    <div className="columns-2 gap-3 md:columns-3 lg:columns-4 xl:columns-5">
      {children}
    </div>
  );
}

export function GalleryItem({ children }: { children: ReactNode }) {
  return <div className="mb-4 break-inside-avoid">{children}</div>;
}
