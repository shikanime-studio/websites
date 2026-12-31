import { useAtomValue } from "@effect/atom-react";
import { useId } from "react";
import { useWords } from "../../i18n/messages";
import { recordAtom } from "../../lib/troubleshooting/troubleshooting-atoms";
import { TroubleList } from "./TroubleList";
import { WorkList } from "./WorkList";

/** What was noted, for who wants to know more. */
export function TroubleDetails() {
  const t = useWords();
  const id = useId();
  const { troubles, work, running } = useAtomValue(recordAtom);
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 text-xs">
      <h3 id={id} className="m-0 text-base font-semibold">
        {t("trouble.details")}
      </h3>
      <TroubleList troubles={troubles} />
      <WorkList work={work} running={running} />
    </section>
  );
}
