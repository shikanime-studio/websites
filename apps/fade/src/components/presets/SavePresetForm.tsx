import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useMemo, useState } from "react";
import { useWords } from "../../i18n/messages";
import { stackAtom } from "../../lib/edits/edits-atoms";
import { lookOfPhoto } from "../../lib/presets/look-of-photo";
import { peopleKeyOf, peopleLookOf } from "../../lib/presets/people-look";
import { presetsAtom } from "../../lib/presets/presets";
import { OnOthers } from "./OnOthers";
import { SavedModules } from "./SavedModules";

interface SavePresetFormProps {
  id: string;
  onSaved: () => void;
}

/** What was done to the photo, without what is left out of it. */
function useKeptLook() {
  const graph = useAtomValue(stackAtom);
  const [leftOut, setLeftOut] = useState<ReadonlySet<string>>(() => new Set());
  const look = useMemo(
    () => ({ modules: lookOfPhoto(graph), people: peopleLookOf(graph) }),
    [graph],
  );
  const kept = useMemo(
    () => ({
      modules: Object.fromEntries(
        Object.entries(look.modules).filter(([module]) => !leftOut.has(module)),
      ),
      people: look.people.filter((edit) => !leftOut.has(peopleKeyOf(edit))),
    }),
    [look, leftOut],
  );
  const leaveOut = (key: string, isLeftOut: boolean) => {
    const others = new Set(leftOut);
    if (isLeftOut) others.add(key);
    else others.delete(key);
    setLeftOut(others);
  };
  return { look, leftOut, leaveOut, kept };
}

/** What a preset is called, what goes into it, and what it does elsewhere. */
export function SavePresetForm({ id, onSaved }: SavePresetFormProps) {
  const t = useWords();
  const change = useAtomSet(presetsAtom);
  const [name, setName] = useState("");
  const [group, setGroup] = useState("");
  const { look, leftOut, leaveOut, kept } = useKeptLook();
  const isEmpty =
    Object.keys(kept.modules).length === 0 && kept.people.length === 0;
  const [isTold, setIsTold] = useState(false);
  const save = () => {
    setIsTold(true);
    if (isEmpty) return;
    change({
      ...{ _tag: "save", ...kept, group: group.trim() },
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
      {isEmpty ? <NothingToSave isTold={isTold} /> : <OnOthers look={kept} />}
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
