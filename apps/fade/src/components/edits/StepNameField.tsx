import { useAtomSet } from "@effect/atom-react";
import { useRef } from "react";
import { useWords } from "../../i18n/messages";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { renamedStepAtom } from "../../lib/edits/step-atoms";

/** Takes another name for a step. Enter keeps it, and Escape does not. */
export function StepNameField({ id, name }: { id: string; name: string }) {
  const t = useWords();
  const dispatch = useAtomSet(editActionAtom);
  const rename = useAtomSet(renamedStepAtom);
  const isLeftRef = useRef(false);

  const leave = (wanted: string) => {
    // Taking the field away also takes the focus from it.
    if (isLeftRef.current) return;
    isLeftRef.current = true;
    if (wanted !== name) dispatch({ _tag: "rename", id, name: wanted });
    rename(null);
  };
  return (
    <input
      // It is there because someone asked to type in it.
      ref={(field) => {
        if (field && document.activeElement !== field) {
          field.focus();
          field.select();
        }
      }}
      aria-label={t("step.name")}
      className="bg-surface text-primary border-accent-bg mx-1 min-w-0 flex-1 border px-1 text-sm select-text pointer-coarse:text-[16px]"
      defaultValue={name}
      enterKeyHint="done"
      maxLength={80}
      onBlur={({ currentTarget }) => leave(currentTarget.value)}
      onKeyDown={(event) => {
        // The keys of the editor are not for who types.
        event.stopPropagation();
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Enter") leave(event.currentTarget.value);
        if (event.key === "Escape") leave(name);
      }}
      // Dragging in it chooses text, and not another place for the step.
      onPointerDown={(event) => event.stopPropagation()}
    />
  );
}
