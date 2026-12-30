import { AskBar } from "../ask/AskBar";
import { ChosenBar } from "../photos/ChosenBar";
import { MainViewer } from "../photos/MainViewer";

/** The chosen photo, or what there is to do without one. */
export function OnePhoto() {
  return (
    <>
      <MainViewer />
      <AskBar />
      <ChosenBar isBrowsing={false} />
    </>
  );
}
