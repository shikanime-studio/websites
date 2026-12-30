import { useGallery } from "../../hooks/photos/useGallery";
import { useWorkspace } from "../../hooks/workspace/useWorkspace";
import { LibraryBar } from "../library/LibraryBar";
import { ChosenBar } from "../photos/ChosenBar";
import { PhotoGrid } from "../photos/PhotoGrid";
import { OnePhoto } from "./OnePhoto";

/** All photos, to choose one from. */
export function AllPhotos() {
  const { openPlace } = useWorkspace();
  const { files } = useGallery();
  return (
    <>
      <LibraryBar />
      {files.length === 0 ? (
        <OnePhoto />
      ) : (
        <>
          <PhotoGrid onOpen={() => openPlace("edit")} />
          <ChosenBar isBrowsing />
        </>
      )}
    </>
  );
}
