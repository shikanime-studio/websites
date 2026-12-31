import type { Plan } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { useState } from "react";
import { usePageForm } from "../../hooks/usePageForm";
import { useWords } from "../../i18n/messages";
import { PAGE_POLICY } from "../../lib/config";
import { firstWindow } from "../../lib/planner/planner";
import { WindowForm } from "./WindowForm";

/** What there is before anyone has said which days to look at. */
export function StartPlanning({ plan, token }: { plan: Plan; token: string }) {
  const t = useWords();
  const { form, open } = usePageForm();
  const [initial] = useState(() =>
    firstWindow(plan.timezone, {
      ...PAGE_POLICY,
      now: Date.now(),
    }),
  );
  return form === "days" ? (
    <WindowForm
      initial={initial}
      onSaved={() => {
        open(null);
      }}
      token={token}
    />
  ) : (
    <div>
      <Button
        label={t("plan.start")}
        onClick={() => {
          open("days");
        }}
        variant="secondary"
      />
    </div>
  );
}
