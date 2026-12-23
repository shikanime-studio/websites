import type { OpenPhoto } from "@shikanime-studio/images/worker";
import type { Drawing } from "../lib/photo-atoms";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useEffect } from "react";
import { overlaysAtom } from "../lib/edits-atoms";
import { drawingAtom } from "../lib/photo-atoms";

/** Enough pixels to fill the window, and no more. */
const windowLongEdge = () =>
  Math.ceil(
    Math.max(window.innerWidth, window.innerHeight) * window.devicePixelRatio,
  );

/** Keep the photo on screen in step with its overlays. */
export function useDrawing(photo: OpenPhoto): Drawing | null {
  const [drawing, setDrawing] = useAtom(drawingAtom);
  const overlays = useAtomValue(overlaysAtom);

  useEffect(() => {
    setDrawing({ photo, bitmap: null, histogram: null });
    return () => setDrawing(null);
  }, [photo, setDrawing]);

  useEffect(() => {
    const draw = async () => {
      const longEdge = windowLongEdge();
      const frame = await photo.render(overlays, { longEdge, histogram: true });
      // An older frame is still shown: it is closer than the one before it.
      if (!frame) return;
      setDrawing((now) => {
        if (now?.photo !== photo) return now;
        return { photo, ...frame };
      });
    };
    draw().catch((error: unknown) => {
      console.error("Could not draw the photo:", error);
    });
  }, [photo, overlays, setDrawing]);

  return drawing?.photo === photo ? drawing : null;
}
