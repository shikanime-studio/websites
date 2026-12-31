import { useIsPhone } from "../../hooks/useIsPhone";
import { AskBar } from "../ask/AskBar";
import { AskMemory } from "../ask/AskMemory";
import { ChosenBar } from "../photos/ChosenBar";
import { MainViewer } from "../photos/MainViewer";

/** The chosen photo, or what there is to do without one. */
export function OnePhoto() {
  const isPhone = useIsPhone();
  return (
    <>
      {/* The bar lies over the photo, which keeps its size when it comes up. */}
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <MainViewer />
        <ChosenBar />
      </div>
      {isPhone && <AskBar />}
      <AskMemory />
    </>
  );
}
