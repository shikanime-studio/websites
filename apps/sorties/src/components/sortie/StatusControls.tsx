import type { SortieKind, SortieStatus } from "../../lib/sortie/sortie";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useRouter } from "@tanstack/react-router";
import { Exit } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { nextStatuses, statusKey } from "../../lib/sortie/sortie";
import { Client } from "../../rpc/client";
import { Panel } from "../Panel";

/** Moves a sortie to its next stage, for the person who runs it. */
export function StatusControls({
  id,
  isDated,
  kind,
  status,
  token,
}: {
  id: number;
  isDated: boolean;
  kind: SortieKind;
  status: SortieStatus;
  token: string;
}) {
  const t = useWords();
  const toast = useToast();
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const changeStatus = useAtomSet(Client.mutation("changeSortieStatus"), {
    mode: "promiseExit",
  });
  const next = nextStatuses(kind, status, isDated);

  async function move(to: SortieStatus) {
    setIsBusy(true);
    const exit = await changeStatus({
      payload: { id, status: to },
      reactivityKeys: [
        { sortie: [String(id)] },
        { plan: [token] },
        "sorties",
      ],
    });
    setIsBusy(false);
    if (Exit.isFailure(exit)) {
      toast({ body: t("detail.statusChangeFailed"), type: "error" });
      return;
    }
    toast({ body: t("detail.statusUpdated"), type: "info" });
    await router.invalidate();
  }

  return (
    <Panel label={t("detail.nextStep")}>
      {next.length === 0 ? (
        <p className="text-secondary text-sm">
          {t(kind === "outing" ? "status.finalOuting" : "status.final")}
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {next.map((to) => (
            <Button
              isDisabled={isBusy}
              key={to}
              label={t("status.moveToNext", { status: t(statusKey(kind, to)) })}
              onClick={() => {
                void move(to);
              }}
              variant="secondary"
            />
          ))}
        </div>
      )}
    </Panel>
  );
}
