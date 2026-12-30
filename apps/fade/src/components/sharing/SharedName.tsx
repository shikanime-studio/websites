import type { ProjectPage } from "@shikanime-studio/fade-sdk/contract";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtomSet } from "@effect/atom-react";
import { useState } from "react";
import { useChange } from "../../hooks/sharing/useChange";
import { useWords } from "../../i18n/messages";
import { Projects } from "../../lib/sharing/sharing-atoms";
import { Client } from "../../rpc/client";

/** The name of the project, for its owner to change. */
export function SharedName({ project }: { project: ProjectPage }) {
  const t = useWords();
  const rename = useAtomSet(Client.mutation("renameProject"), {
    mode: "promiseExit",
  });
  const { change, isChanging } = useChange();
  const [draft, setDraft] = useState<string | null>(null);
  const name = draft ?? project.name;
  const isOwner = project.role === "owner";
  const isSame = !name.trim() || name.trim() === project.name;

  const save = async () => {
    if (isSame || isChanging) return;
    const isSaved = await change(() =>
      rename({
        payload: { project: project.id, name: name.trim() },
        reactivityKeys: Projects,
      }),
    );
    if (isSaved) setDraft(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <TextInput
        label={t("sharing.name")}
        value={name}
        isDisabled={!isOwner}
        {...(!isOwner && { description: t("sharing.ownerOnly") })}
        onChange={setDraft}
        onEnter={() => void save()}
      />
      <Button
        label={t("sharing.rename")}
        variant="secondary"
        isLoading={isChanging}
        isDisabled={!isOwner || isSame}
        onClick={() => void save()}
      />
    </div>
  );
}
