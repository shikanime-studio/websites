import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtomSet } from "@effect/atom-react";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useChange } from "../../hooks/useChange";
import { useProjectRefusals } from "../../hooks/useProjectRefusals";
import { useWords } from "../../i18n/messages";
import { Projects } from "../../lib/atoms";
import { Client } from "../../rpc/client";

/** Makes a project and opens it. */
export function MakeProject() {
  const t = useWords();
  const navigate = useNavigate();
  const make = useAtomSet(Client.mutation("makeProject"), {
    mode: "promiseExit",
  });
  const { change, isChanging } = useChange();
  const refusals = useProjectRefusals();
  const [name, setName] = useState("");
  // The same one when it is tried again, so that there is one project.
  const [id, setId] = useState(() => crypto.randomUUID());

  const save = async () => {
    if (!name.trim() || isChanging) return;
    const isMade = await change(
      () =>
        make({
          payload: { id, name: name.trim() },
          reactivityKeys: Projects,
        }),
      refusals,
    );
    if (!isMade) return;
    setName("");
    setId(crypto.randomUUID());
    await navigate({
      to: "/settings/projects/$project",
      params: { project: id },
    });
  };

  return (
    <Card padding={5}>
      <div className="flex flex-col gap-4">
        <TextInput
          label={t("projects.name")}
          value={name}
          onChange={setName}
          onEnter={() => void save()}
        />
        <Button
          label={t("projects.make")}
          variant="primary"
          isLoading={isChanging}
          isDisabled={!name.trim()}
          onClick={() => void save()}
        />
      </div>
    </Card>
  );
}
