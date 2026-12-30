import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useRouter } from "@tanstack/react-router";
import { Exit } from "effect";
import { useState } from "react";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { useChange } from "../../lib/outbox";

/** Says yes to a request. Everything after it comes by itself. */
export function AcceptRequest({ id }: { id: string }) {
  const t = useWords();
  const why = useWhy();
  const toast = useToast();
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const perform = useChange();

  async function accept() {
    setIsBusy(true);
    const exit = await perform({
      _tag: "changeSortieStatus",
      id,
      status: "accepted",
    });
    setIsBusy(false);
    if (Exit.isFailure(exit)) {
      toast({ body: why(exit.cause), type: "error" });
      return;
    }
    if (exit.value === "waiting") return;
    toast({ body: t("detail.statusUpdated"), type: "info" });
    await router.invalidate();
  }

  return (
    <div>
      <Button
        isDisabled={isBusy}
        label={t("status.accept")}
        onClick={() => {
          void accept();
        }}
        variant="primary"
      />
    </div>
  );
}
