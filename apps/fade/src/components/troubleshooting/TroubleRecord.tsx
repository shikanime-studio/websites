import { useAtomValue } from "@effect/atom-react";
import { recordAtom } from "../../lib/troubleshooting/troubleshooting-atoms";
import { DragPace } from "./DragPace";
import { TroubleList } from "./TroubleList";
import { WorkList } from "./WorkList";

/** What went wrong since Fade was opened, and what is slow. */
export function TroubleRecord() {
  const { troubles, work, running, drags } = useAtomValue(recordAtom);
  return (
    <>
      <TroubleList troubles={troubles} />
      <DragPace drags={drags} />
      <WorkList work={work} running={running} />
    </>
  );
}
