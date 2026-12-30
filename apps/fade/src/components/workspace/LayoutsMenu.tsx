import { Button } from "@astryxdesign/core/Button";
import { Popover } from "@astryxdesign/core/Popover";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { Check, LayoutDashboard, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { usePanels } from "../../hooks/workspace/usePanels";
import { useWords } from "../../i18n/messages";
import { rowStyles } from "../../lib/row-styles";
import {
  isChoosingLayoutAtom,
  savedLayoutsAtom,
} from "../../lib/workspace/layout-atoms";

/** The layouts to go back to in this place, and a way to keep one more. */
export function LayoutsMenu() {
  const t = useWords();
  const [isOpen, setIsOpen] = useAtom(isChoosingLayoutAtom);
  return (
    <Popover
      alignment="end"
      content={<Layouts />}
      isOpen={isOpen}
      label={t("layouts")}
      onOpenChange={setIsOpen}
      width={280}
    >
      <StudioIconButton
        icon={<LayoutDashboard className="h-4.5 w-4.5" />}
        label={t("layouts")}
        size="sm"
        variant="ghost"
      />
    </Popover>
  );
}

function Layouts() {
  const t = useWords();
  const { place, change } = usePanels();
  const layouts = useAtomValue(savedLayoutsAtom)[place];
  const keep = useAtomSet(savedLayoutsAtom);

  if (!layouts) return null;
  return (
    <div className="flex flex-col gap-3">
      <ul
        aria-label={t("layouts")}
        className="m-0 flex list-none flex-col gap-1 p-0"
      >
        <li className="flex">
          <LayoutButton
            name={t("layout.own")}
            isUsed={layouts.isOwn}
            onClick={() => change({ _tag: "reset", place })}
          />
        </li>
        {layouts.saved.map(({ name, isUsed }) => (
          <li key={name} className="flex items-center gap-1">
            <LayoutButton
              name={name}
              isUsed={isUsed}
              onClick={() => change({ _tag: "use", place, name })}
            />
            <StudioIconButton
              icon={<Trash2 className="h-4 w-4" />}
              label={t("layout.delete", { name })}
              size="sm"
              variant="ghost"
              onClick={() => keep({ _tag: "delete", place, name })}
            />
          </li>
        ))}
      </ul>
      <SaveLayout onSave={(name) => keep({ _tag: "save", place, name })} />
    </div>
  );
}

function LayoutButton({
  name,
  isUsed,
  onClick,
}: {
  name: string;
  isUsed: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      xstyle={rowStyles.name}
      aria-pressed={isUsed}
      icon={
        <Check aria-hidden className={`h-4 w-4 ${isUsed ? "" : "opacity-0"}`} />
      }
      label={name}
      size="sm"
      variant="ghost"
      onClick={onClick}
    />
  );
}

/** A name that is there already is for the layout as it is now. */
function SaveLayout({ onSave }: { onSave: (name: string) => void }) {
  const t = useWords();
  const [name, setName] = useState("");
  const wanted = name.trim();
  return (
    <form
      className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (!wanted) return;
        onSave(wanted);
        setName("");
      }}
    >
      <TextInput
        label={t("layout.new")}
        size="sm"
        width="100%"
        value={name}
        onChange={setName}
      />
      <StudioIconButton
        icon={<Plus className="h-4 w-4" />}
        isDisabled={!wanted}
        label={t("layout.save")}
        size="sm"
        type="submit"
        variant="secondary"
      />
    </form>
  );
}
