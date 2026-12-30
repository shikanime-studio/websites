import { useAtomValue } from "@effect/atom-react";
import { recordAtom } from "../../lib/troubleshooting/troubleshooting-atoms";
import { DragPace } from "./DragPace";
import { RestartEngine } from "./RestartEngine";
import { TroubleList } from "./TroubleList";
import { TroubleReport } from "./TroubleReport";
import { WorkList } from "./WorkList";

/** How Fade is doing: what went wrong, what is slow, and what helps. */
export function Troubleshooting() {
  const { troubles, work, running, drags } = useAtomValue(recordAtom);
  return (
    <div className="flex flex-col gap-4 text-xs">
      <TroubleList troubles={troubles} />
      <DragPace drags={drags} />
      <WorkList work={work} running={running} />
      <RestartEngine />
      <TroubleReport />
    </div>
  );
}
