import { useIsPhone } from "../../hooks/useIsPhone";
import { AskBar } from "../ask/AskBar";
import { ChosenBar } from "../photos/ChosenBar";
import { MainViewer } from "../photos/MainViewer";
import { PhotosTrouble } from "../troubles/PhotosTrouble";

/** The chosen photo, or what there is to do without one. */
export function OnePhoto() {
  const isPhone = useIsPhone();
  return (
    <>
      {/* The bar lies over the photo, which keeps its size when it comes up. */}
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <MainViewer />
        <ChosenBar />
        {/* Over the keys to zoom, which are at the bottom too. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-12 z-10">
          <PhotosTrouble />
        </div>
      </div>
      {isPhone && <AskBar />}
    </>
  );
}
