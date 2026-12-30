import type { ScopeId } from "../../lib/scopes/scopes";
import { Needing } from "../attention/Needing";
import { Readout } from "./Readout";
import { ScopeView } from "./ScopeView";

/** One scope, in a panel of its own, and what it measures in numbers. */
export function ScopePanel({ id }: { id: ScopeId }) {
  return (
    <div className="h-full has-[.studio-off]:p-2">
      <Needing of="edits">
        <div className="flex h-full min-h-0 flex-col">
          <ScopeView id={id} />
          <Readout
            values={id === "vectorscope" ? ["H", "S", "L"] : ["R", "G", "B"]}
          />
        </div>
      </Needing>
    </div>
  );
}
