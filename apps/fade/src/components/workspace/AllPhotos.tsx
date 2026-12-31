import { useGallery } from "../../hooks/photos/useGallery";
import { useWorkspace } from "../../hooks/workspace/useWorkspace";
import { ChosenActions } from "../library/ChosenActions";
import { LibraryBar } from "../library/LibraryBar";
import { LibraryDetails } from "../library/LibraryDetails";
import { MainViewer } from "../photos/MainViewer";
import { PhotoGrid } from "../photos/PhotoGrid";

/**
 * All photos, to choose one from. What comes up for them lies over the grid, so
 * that no photo moves away from who is about to press it.
 */
export function AllPhotos() {
  const { openPlace } = useWorkspace();
  const { files } = useGallery();
  return (
    <>
      <LibraryBar />
      {files.length === 0 ? (
        <MainViewer />
      ) : (
        <div className="relative flex min-h-0 flex-1 flex-col">
          <PhotoGrid onOpen={() => openPlace("edit")} />
          <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-end *:pointer-events-auto">
            <LibraryDetails />
            <ChosenActions />
          </div>
        </div>
      )}
    </>
  );
}
