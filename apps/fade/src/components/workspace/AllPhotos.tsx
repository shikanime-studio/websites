import { useWay } from "../../hooks/judging/useWay";
import { useGallery } from "../../hooks/photos/useGallery";
import { useWorkspace } from "../../hooks/workspace/useWorkspace";
import { HeadToHead } from "../judging/HeadToHead";
import { OneByOne } from "../judging/OneByOne";
import { SeveralAtOnce } from "../judging/SeveralAtOnce";
import { ChosenActions } from "../library/ChosenActions";
import { LibraryBar } from "../library/LibraryBar";
import { LibraryDetails } from "../library/LibraryDetails";
import { MainViewer } from "../photos/MainViewer";
import { PhotoGrid } from "../photos/PhotoGrid";
import { PhotosTrouble } from "../troubles/PhotosTrouble";

/**
 * All photos, to choose one from. What comes up for them lies over the grid, so
 * that no photo moves away from who is about to press it.
 */
export function AllPhotos() {
  const { show } = useWorkspace();
  const { files } = useGallery();
  const [way] = useWay();
  return (
    <>
      <LibraryBar />
      {files.length === 0 ? (
        <MainViewer />
      ) : (
        <div className="relative flex min-h-0 flex-1 flex-col">
          {way === "grid" && <PhotoGrid onOpen={() => show("one")} />}
          {way === "one" && <OneByOne />}
          {way === "duel" && <HeadToHead />}
          {way === "several" && <SeveralAtOnce />}
          <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-end">
            <PhotosTrouble />
            <div className="pointer-events-auto">
              <LibraryDetails />
              {way === "grid" && <ChosenActions />}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
