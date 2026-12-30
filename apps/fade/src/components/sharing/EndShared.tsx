import type { ProjectPage } from "@shikanime-studio/fade-sdk/contract";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useChange } from "../../hooks/sharing/useChange";
import { useWords } from "../../i18n/messages";
import { Projects } from "../../lib/sharing/sharing-atoms";
import { Client } from "../../rpc/client";

/** The owner deletes the project, and everyone else can leave it. */
export function EndShared({ project }: { project: ProjectPage }) {
  const t = useWords();
  const navigate = useNavigate();
  const remove = useAtomSet(Client.mutation("deleteProject"), {
    mode: "promiseExit",
  });
  const leave = useAtomSet(Client.mutation("leaveProject"), {
    mode: "promiseExit",
  });
  const { change, isChanging } = useChange();
  const [isAsking, setIsAsking] = useState(false);
  const isOwner = project.role === "owner";
  const label = t(isOwner ? "sharing.delete" : "sharing.leave");

  return (
    <>
      <Button
        label={label}
        variant="destructive"
        onClick={() => setIsAsking(true)}
      />
      <AlertDialog
        isOpen={isAsking}
        onOpenChange={setIsAsking}
        title={label}
        description={t(isOwner ? "sharing.deleteBody" : "sharing.leaveBody")}
        actionLabel={label}
        isActionLoading={isChanging}
        onAction={async () => {
          const end = isOwner ? remove : leave;
          const isDone = await change(() =>
            end({
              payload: { project: project.id },
              reactivityKeys: Projects,
            }),
          );
          setIsAsking(false);
          if (isDone) await navigate({ to: "/shared" });
        }}
      />
    </>
  );
}
