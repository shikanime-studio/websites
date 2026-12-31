import { Collapsible } from "@astryxdesign/core/Collapsible";
import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { recordAtom } from "../../lib/troubleshooting/troubleshooting-atoms";
import { TroubleList } from "./TroubleList";
import { WorkList } from "./WorkList";

/** What was noted, for who wants to know more. Closed until then. */
export function TroubleDetails() {
  const t = useWords();
  return (
    <Collapsible defaultIsOpen={false} trigger={t("trouble.details")}>
      <Noted />
    </Collapsible>
  );
}

function Noted() {
  const { troubles, work, running } = useAtomValue(recordAtom);
  return (
    <div className="flex flex-col gap-4 pt-3 text-xs">
      <TroubleList troubles={troubles} />
      <WorkList work={work} running={running} />
    </div>
  );
}
