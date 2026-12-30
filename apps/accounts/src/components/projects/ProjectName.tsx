import type { ProjectPage } from "../../rpc/contract";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtomSet } from "@effect/atom-react";
import { useState } from "react";
import { useChange } from "../../hooks/useChange";
import { useProjectRefusals } from "../../hooks/useProjectRefusals";
import { useWords } from "../../i18n/messages";
import { Projects } from "../../lib/atoms";
import { Client } from "../../rpc/client";

/** The name of the project, for its owner to change. */
export function ProjectName({ project }: { project: ProjectPage }) {
  const t = useWords();
  const rename = useAtomSet(Client.mutation("renameProject"), {
    mode: "promiseExit",
  });
  const { change, isChanging } = useChange();
  const refusals = useProjectRefusals();
  const [draft, setDraft] = useState<string | null>(null);
  const name = draft ?? project.name;
  const isOwner = project.role === "owner";
  const isSame = !name.trim() || name.trim() === project.name;

  const save = async () => {
    if (isSame || isChanging) return;
    const isSaved = await change(
      () =>
        rename({
          payload: { project: project.id, name: name.trim() },
          reactivityKeys: Projects,
        }),
      refusals,
    );
    if (isSaved) setDraft(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <TextInput
        label={t("projects.name")}
        value={name}
        isDisabled={!isOwner}
        {...(!isOwner && { description: t("project.ownerOnly") })}
        onChange={setDraft}
        onEnter={() => void save()}
      />
      <Button
        label={t("project.rename")}
        variant="secondary"
        isLoading={isChanging}
        isDisabled={!isOwner || isSame}
        onClick={() => void save()}
      />
    </div>
  );
}
