import { RestartEngine } from "./RestartEngine";
import { TroubleRecord } from "./TroubleRecord";
import { TroubleReport } from "./TroubleReport";

/** The panel in the editor: how Fade is doing, and what helps. */
export function Troubleshooting() {
  return (
    <div className="flex flex-col gap-4 text-xs">
      <TroubleRecord />
      <RestartEngine />
      <TroubleReport />
    </div>
  );
}
