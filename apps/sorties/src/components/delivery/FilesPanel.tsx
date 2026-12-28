import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { TooMany } from "@shikanime-studio/app/access/projects";
import { useOnlineOnly } from "@shikanime-studio/app/use-online-only";
import { Cause, Exit } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { folderAtom } from "../../lib/atoms";
import { SharedFolders } from "../../lib/delivery/folder-atoms";
import { Client } from "../../rpc/client";
import { NotConnected } from "../../rpc/contract";
import { Connect } from "./Connect";
import { DeliveryPanel } from "./DeliveryPanel";
import { FolderPanel } from "./FolderPanel";

/**
 * The files of a sortie: in the folder that its people share, if someone made
 * one, or else sent for a week.
 */
export function FilesPanel(sortie: { sortieId: number; token: string }) {
  const { token } = sortie;
  const weekly = <DeliveryPanel {...sortie} />;
  return AsyncResult.match(useAtomValue(folderAtom(token)), {
    onInitial: () => null,
    onFailure: () => weekly,
    onSuccess: ({ value: { project, isMine, canMake, isConnected } }) =>
      project !== null ? (
        <FolderPanel
          isMine={isMine}
          project={project}
          token={token}
          weekly={weekly}
        >
          <DeliveryPanel {...sortie} isOver />
        </FolderPanel>
      ) : canMake ? (
        <DeliveryPanel {...sortie}>
          <MakeFolder isConnected={isConnected} token={token} />
        </DeliveryPanel>
      ) : (
        weekly
      ),
  });
}

function MakeFolder({
  isConnected,
  token,
}: {
  isConnected: boolean;
  token: string;
}) {
  const t = useWords();
  const toast = useToast();
  const onlineOnly = useOnlineOnly();
  const [isBusy, setIsBusy] = useState(false);
  // What was allowed may have been taken back in Accounts since.
  const [isRefused, setIsRefused] = useState(false);
  const make = useAtomSet(Client.mutation("makeFolder"), {
    mode: "promiseExit",
  });

  async function onMake() {
    setIsBusy(true);
    const exit = await make({
      payload: { token },
      reactivityKeys: [{ folder: [token] }, SharedFolders],
    });
    setIsBusy(false);
    if (Exit.isSuccess(exit)) return;
    const error = Cause.squash(exit.cause);
    if (error instanceof NotConnected) setIsRefused(true);
    toast({
      body: t(
        error instanceof TooMany ? "folder.tooMany" : "folder.makeFailed",
      ),
      type: "error",
    });
  }

  return (
    <div className="border-border border-t pt-4">
      {isConnected && !isRefused ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-secondary text-sm">{t("folder.makeHint")}</p>
          <Button
            isLoading={isBusy}
            label={t("folder.make")}
            {...onlineOnly}
            onClick={() => {
              void onMake();
            }}
            variant="secondary"
          />
        </div>
      ) : (
        <Connect
          access="project-making"
          hint={t("folder.connectHint")}
          label={t("folder.connect")}
        />
      )}
    </div>
  );
}
