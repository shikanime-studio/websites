import { useCallback, useRef, useState } from "react";
import { useFillsPicture } from "../together/filling";
import { next, Picture, PictureEvent } from "./picture";

/** The picture itself, or the one inside of what holds it. */
const imageIn = (holder: HTMLElement) =>
  holder instanceof HTMLImageElement ? holder : holder.querySelector("img");

/**
 * Tells how far a picture was before anyone listened, as on a page that the
 * server made. Of one that is still on its way, its events tell.
 */
function tellKnown(
  image: HTMLImageElement,
  { onLoad, onError }: { onLoad: () => void; onError: () => void },
) {
  if (!image.complete) return;
  // Without a width it is broken, or a drawing that doesn't say its size.
  if (image.naturalWidth > 0) onLoad();
  else image.decode().then(onLoad, onError);
}

/**
 * Follows the picture at an address, and waits for a new one anew. React holds
 * the state and not an atom: two pictures of one address load apart, and pages
 * that show little else stay small.
 */
export function usePicture(address: string | null | undefined) {
  const src = address || undefined;
  const [known, setKnown] = useState<Picture>(Picture.None);
  const picture = next(known, PictureEvent.Asked({ src }));
  if (picture !== known) setKnown(picture);

  const onLoad = useCallback(() => {
    if (src) setKnown((last) => next(last, PictureEvent.Loaded({ src })));
  }, [src]);
  const onError = useCallback(() => {
    if (src) setKnown((last) => next(last, PictureEvent.Broke({ src })));
  }, [src]);
  // Astryx hands on a new ref each time, so it can run often: `next` keeps the
  // state as it is where nothing is new.
  const holderRef = useRef<HTMLElement>(null);
  const ref = useCallback(
    (holder: HTMLElement | null) => {
      holderRef.current = holder;
      const image = holder && imageIn(holder);
      if (image) tellKnown(image, { onLoad, onError });
    },
    [onLoad, onError],
  );
  useFillsPicture(holderRef, picture._tag === "Loading");
  return { picture, onLoad, onError, /** For it, or what holds it. */ ref };
}
