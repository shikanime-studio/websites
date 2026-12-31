import { useCallback, useState } from "react";

/** How far a picture is. One without an address has nothing to wait for. */
export type PictureState = "none" | "loading" | "shown" | "failed";

/** The picture itself, or the one inside of what holds it. */
const imageIn = (holder: HTMLElement) =>
  holder instanceof HTMLImageElement ? holder : holder.querySelector("img");

/**
 * Tells how far a picture was before anyone listened, as on a page that the
 * server made. Of one that is still on its way, its events tell.
 */
function tellKnown(
  image: HTMLImageElement,
  tell: (state: PictureState) => void,
) {
  if (!image.complete) return;
  // Without a width it is broken, or a drawing that doesn't say its size.
  if (image.naturalWidth > 0) tell("shown");
  else
    image.decode().then(
      () => tell("shown"),
      () => tell("failed"),
    );
}

/** Follows the picture at an address. A new address is waited for anew. */
export function usePicture(src: string | undefined) {
  const [known, setKnown] = useState<{ src: string; state: PictureState }>();
  const tell = useCallback(
    (state: PictureState) => {
      if (!src) return;
      // Astryx hands on a new ref each time, which must not start all over.
      setKnown((last) =>
        last?.src === src && last.state === state ? last : { src, state },
      );
    },
    [src],
  );
  const ref = useCallback(
    (holder: HTMLElement | null) => {
      const image = holder && imageIn(holder);
      if (!image) return;
      let isGone = false;
      tellKnown(image, (state) => {
        if (!isGone) tell(state);
      });
      return () => {
        isGone = true;
      };
    },
    [tell],
  );
  const waiting: PictureState = src ? "loading" : "none";
  return {
    state: known?.src === src ? (known?.state ?? waiting) : waiting,
    /** For the picture, or for what holds it. */
    ref,
    onLoad: useCallback(() => tell("shown"), [tell]),
    onError: useCallback(() => tell("failed"), [tell]),
  };
}
