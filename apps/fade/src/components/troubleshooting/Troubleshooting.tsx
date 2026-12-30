import { RestartEngine } from "./RestartEngine";
import { TroubleDetails } from "./TroubleDetails";
import { TroubleReport } from "./TroubleReport";
import { TroubleSigns } from "./TroubleSigns";

/** The panel in the editor: how Fade is doing, and what helps. */
export function Troubleshooting() {
  return (
    <div className="flex flex-col gap-5 text-sm">
      <TroubleSigns />
      <RestartEngine />
      <TroubleReport />
      <TroubleDetails />
    </div>
  );
}
