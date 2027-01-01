import { useRef } from "react";
import { useFillsPicture } from "../../together/filling";

/**
 * The ring in the middle of a picture that is not there yet, for one that is
 * drawn instead of loaded. It fills its place, and shows after a moment only.
 */
export function StudioPictureLoading() {
  const ref = useRef<HTMLSpanElement>(null);
  useFillsPicture(ref, true);
  return (
    <span
      aria-hidden
      className="studio-picture-loading"
      data-picture="loading"
      ref={ref}
    />
  );
}
