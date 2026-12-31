import { FilterNotice } from "../library/FilterNotice";
import { Filmstrip } from "./Filmstrip";
import { PhotoGrid } from "./PhotoGrid";

/** The photos to go to: in rows, or in one where there is no height for more. */
export function PhotosPanel({ isWide }: { isWide: boolean }) {
  if (isWide) return <Filmstrip />;
  return (
    <div className="flex h-full min-w-0">
      <FilterNotice />
      <PhotoGrid />
    </div>
  );
}
