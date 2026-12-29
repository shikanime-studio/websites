import type { Plan } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { firstWindow } from "../../lib/planner/planner";
import { Panel } from "../pages/Panel";
import { WindowForm } from "./WindowForm";

/** What there is before anyone has said which days to look at. */
export function StartPlanning({ plan, token }: { plan: Plan; token: string }) {
  const t = useWords();
  const [isOpen, setIsOpen] = useState(false);
  const [initial] = useState(() => firstWindow(plan.timezone, Date.now()));
  return (
    <Panel label={t("plan.title")}>
      {isOpen ? (
        <WindowForm initial={initial} token={token} />
      ) : (
        <div>
          <Button
            label={t("plan.start")}
            onClick={() => {
              setIsOpen(true);
            }}
            variant="secondary"
          />
        </div>
      )}
    </Panel>
  );
}
