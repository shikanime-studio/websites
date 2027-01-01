import type { Size } from "@shikanime-studio/images";
import { Equal } from "effect";
import { debounce, make, withEquality } from "effect/reactivity/Atom";
import { PAGE_POLICY } from "../config";

/** How much room there is for the photo, in pixels of the screen. */

/** The space the photo is shown in. */
export const viewportAtom = make<(Size & { readonly ratio: number }) | null>(
  null,
);

/** Whether the photo is over the whole window, and not only in its space. */
export const isOverWindowAtom = make(false);

const windowSize = (): Size => ({
  width: Math.ceil(window.innerWidth * window.devicePixelRatio),
  height: Math.ceil(window.innerHeight * window.devicePixelRatio),
});

const windowAtom = make((get) => {
  const onResize = () => get.setSelf(windowSize());
  window.addEventListener("resize", onResize);
  get.addFinalizer(() => window.removeEventListener("resize", onResize));
  return windowSize();
});

const roomAtom = make((get): Size => {
  const viewport = get(viewportAtom);
  if (get(isOverWindowAtom) || !viewport?.width || !viewport.height) {
    return get(windowAtom);
  }
  return { width: viewport.width, height: viewport.height };
}).pipe(withEquality(Equal.equals));

/**
 * What to draw the whole photo for. A browser scales a drawing that is larger
 * than its place roughly, so it is as large as it shows. It waits for who pulls
 * at a panel or the window to be done.
 */
export const roomToDrawAtom = debounce(roomAtom, PAGE_POLICY.rest.room);

/** A length on the page in pixels of this screen, for a picture as sharp. */
export const onThisScreen = (length: number): number =>
  Math.ceil(length * window.devicePixelRatio);
