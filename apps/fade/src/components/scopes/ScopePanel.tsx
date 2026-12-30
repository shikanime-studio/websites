import type { ScopeId } from "../../lib/scopes/scopes";
import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { hasNoGpuAtom } from "../../lib/photos/gallery-atoms";
import { Readout } from "./Readout";
import { ScopeView } from "./ScopeView";

/** One scope, in a panel of its own, and what it measures in numbers. */
export function ScopePanel({ id }: { id: ScopeId }) {
  const t = useWords();
  if (useAtomValue(hasNoGpuAtom)) {
    return <p className="text-secondary m-0 p-3 text-xs">{t("scope.noGpu")}</p>;
  }
  return (
    <div className="flex h-full min-h-0 flex-col">
      <ScopeView id={id} />
      <Readout
        values={id === "vectorscope" ? ["H", "S", "L"] : ["R", "G", "B"]}
      />
    </div>
  );
}
