import type { WindowValue } from "../../lib/planner/planner";
import { Button } from "@astryxdesign/core/Button";
import { useState } from "react";
import { usePlanCalls } from "../../hooks/usePlanCalls";
import { useWords } from "../../i18n/messages";
import { WindowFields } from "./WindowFields";

/** Sets the days that everyone's calendar is looked through for. */
export function WindowForm({
  initial,
  token,
  onSaved,
}: {
  initial: WindowValue;
  token: string;
  onSaved?: () => void;
}) {
  const t = useWords();
  const { isBusy, saveWindow } = usePlanCalls(token);
  const [value, setValue] = useState(initial);
  return (
    <form
      className="flex flex-col items-start gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void saveWindow(value).then((saved) => {
          if (saved !== null) onSaved?.();
        });
      }}
    >
      <WindowFields onChange={setValue} value={value} />
      <Button
        isLoading={isBusy}
        label={t("plan.saveWindow")}
        type="submit"
        variant="secondary"
      />
    </form>
  );
}
