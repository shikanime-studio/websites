import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useMemo, useState } from "react";
import { useWords } from "../../i18n/messages";
import { stackAtom } from "../../lib/edits/edits-atoms";
import { lookOfPhoto } from "../../lib/presets/look-of-photo";
import { presetsAtom } from "../../lib/presets/presets";
import { OnOthers } from "./OnOthers";
import { SavedModules } from "./SavedModules";

interface SavePresetFormProps {
  id: string;
  onSaved: () => void;
}

/** The look of the photo, without the modules that are left out of it. */
function useKeptLook() {
  const graph = useAtomValue(stackAtom);
  const [leftOut, setLeftOut] = useState<ReadonlySet<string>>(() => new Set());
  const look = useMemo(() => lookOfPhoto(graph), [graph]);
  const modules = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(look).filter(([module]) => !leftOut.has(module)),
      ),
    [look, leftOut],
  );
  const leaveOut = (module: string, isLeftOut: boolean) => {
    const others = new Set(leftOut);
    if (isLeftOut) others.add(module);
    else others.delete(module);
    setLeftOut(others);
  };
  return { look, leftOut, leaveOut, modules };
}

/** What a preset is called, what goes into it, and what it does elsewhere. */
export function SavePresetForm({ id, onSaved }: SavePresetFormProps) {
  const t = useWords();
  const change = useAtomSet(presetsAtom);
  const [name, setName] = useState("");
  const [group, setGroup] = useState("");
  const { look, leftOut, leaveOut, modules } = useKeptLook();
  const isEmpty = Object.keys(modules).length === 0;
  const [isTold, setIsTold] = useState(false);
  const save = () => {
    setIsTold(true);
    if (isEmpty) return;
    change({
      ...{ _tag: "save", modules, group: group.trim() },
      name: name.trim() || t("presets.unnamed"),
    });
    onSaved();
  };
  return (
    <form
      id={id}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <TextInput
        label={t("presets.name")}
        value={name}
        width="100%"
        onChange={setName}
      />
      <TextInput
        label={t("presets.group")}
        isOptional
        value={group}
        width="100%"
        onChange={setGroup}
      />
      <SavedModules look={look} leftOut={leftOut} onLeaveOut={leaveOut} />
      {isEmpty ? (
        <NothingToSave isTold={isTold} />
      ) : (
        <OnOthers look={modules} />
      )}
    </form>
  );
}

function NothingToSave({ isTold }: { isTold: boolean }) {
  const t = useWords();
  return (
    <p role={isTold ? "alert" : undefined} className="m-0 text-sm">
      {t("presets.nothing")}
    </p>
  );
}
