import type { Project } from "../../lib/projects/projects";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent, LayoutFooter } from "@astryxdesign/core/Layout";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom } from "@effect/atom-react";
import { Cause, Exit } from "effect";
import { useState } from "react";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { renameProjectAtom } from "../../lib/projects/project-atoms";

interface AskProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly project: Project;
}

/** Asks for the new name of a project. */
export function RenameProject({ isOpen, onClose, project }: AskProps) {
  const t = useWords();
  return (
    <Dialog
      aria-label={t("project.renameTitle")}
      isOpen={isOpen}
      onOpenChange={(open) => (open ? null : onClose())}
      purpose="form"
    >
      {isOpen && <RenameForm onClose={onClose} project={project} />}
    </Dialog>
  );
}

function RenameForm({
  onClose,
  project: { id, name: before },
}: Omit<AskProps, "isOpen">) {
  const t = useWords();
  const why = useWhy();
  const [name, setName] = useState(before);
  const [renaming, rename] = useAtom(renameProjectAtom, {
    mode: "promiseExit",
  });
  const toast = useToast();
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        const exit = await rename({ id, name });
        if (Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause)) {
          toast({
            body: why(exit.cause, t("project.renameFailed")),
            type: "error",
          });
        }
        onClose();
      }}
    >
      <Layout
        header={
          <DialogHeader
            title={t("project.renameTitle")}
            onOpenChange={(open) => (open ? null : onClose())}
          />
        }
        content={
          <LayoutContent>
            <TextInput
              label={t("project.name")}
              onChange={setName}
              value={name}
              width="100%"
            />
          </LayoutContent>
        }
        footer={
          <LayoutFooter>
            <Button
              isDisabled={name.trim() === ""}
              isLoading={renaming.waiting}
              label={t("project.rename")}
              type="submit"
              variant="primary"
            />
          </LayoutFooter>
        }
      />
    </form>
  );
}
