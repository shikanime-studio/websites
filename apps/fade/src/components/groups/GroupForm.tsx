import type { ToolGroup } from "../../lib/workspace/tool-groups";
import { Button } from "@astryxdesign/core/Button";
import { DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent, LayoutFooter } from "@astryxdesign/core/Layout";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useState } from "react";
import { useToolGroups } from "../../hooks/workspace/useToolGroups";
import { useWords } from "../../i18n/messages";
import { GroupChoice } from "./GroupChoice";

interface GroupFormProps {
  group: ToolGroup;
  isNew: boolean;
  title: string;
  onClose: () => void;
}

/** The tools stay in the order that they are ticked. */
export function GroupForm({ group, isNew, title, onClose }: GroupFormProps) {
  const t = useWords();
  const { show, changeGroup } = useToolGroups();
  const [{ id }] = useState(group);
  const [name, setName] = useState(group.name ?? "");
  const [tools, setTools] = useState(group.tools);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        changeGroup({ _tag: "set", id, name, tools });
        if (isNew) show(id);
        onClose();
      }}
    >
      <Layout
        header={
          <DialogHeader
            title={title}
            onOpenChange={(open) => (open ? null : onClose())}
          />
        }
        content={
          <LayoutContent>
            <div className="flex flex-col gap-4">
              <TextInput
                label={t("groups.name")}
                onChange={setName}
                value={name}
                width="100%"
              />
              <GroupChoice chosen={tools} onChange={setTools} />
            </div>
          </LayoutContent>
        }
        footer={
          <LayoutFooter>
            <div className="flex justify-end gap-2">
              {!isNew && <DeleteKey id={id} onDeleted={onClose} />}
              <SaveKey isDisabled={tools.length === 0} />
            </div>
          </LayoutFooter>
        }
      />
    </form>
  );
}

function SaveKey({ isDisabled }: { isDisabled: boolean }) {
  const t = useWords();
  return (
    <Button
      isDisabled={isDisabled}
      label={t("groups.save")}
      type="submit"
      variant="primary"
    />
  );
}

function DeleteKey({
  id,
  onDeleted,
}: Pick<ToolGroup, "id"> & { onDeleted: () => void }) {
  const t = useWords();
  const { changeGroup } = useToolGroups();
  return (
    <Button
      label={t("groups.delete")}
      onClick={() => {
        changeGroup({ _tag: "delete", id });
        onDeleted();
      }}
      type="button"
      variant="ghost"
    />
  );
}
