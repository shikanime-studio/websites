import type { Version } from "../../lib/edits/edits";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import {
  StudioEditableMark,
  StudioInlineField,
} from "@shikanime-studio/design";
import * as stylex from "@stylexjs/stylex";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useRef } from "react";
import { useWords } from "../../i18n/messages";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { shortcuts } from "../../lib/shortcuts/shortcuts";
import { VersionPreview } from "./VersionPreview";

const styles = stylex.create({
  name: {
    height: "auto",
    justifyContent: "flex-start",
    minWidth: 0,
    paddingBlock: 0,
    textAlign: "start",
    whiteSpace: "normal",
  },
});

export type NameState = "shown" | "renamed";

interface VersionKeyProps {
  readonly version: Version;
  /** What it is called. */
  readonly name: string;
  /** The same, with who made it. */
  readonly label: string;
  readonly isShown: boolean;
  readonly isPinned: boolean;
  readonly nameState: NameState;
  readonly onShow: () => void;
  readonly onNameState: (state: NameState) => void;
}

/** Shows a version. A double click on its name is to change that. */
export function VersionKey({ nameState, ...version }: VersionKeyProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { onNameState } = version;
  const rename = () => onNameState("renamed");
  // Elsewhere, the same key gives the chosen step another name.
  useHotkey(shortcuts.renameStep, rename, { target: ref });
  return (
    // The field lies over the name, so that nothing around it moves.
    <div ref={ref} className="relative flex">
      <ShowKey {...version} nameState={nameState} onRename={rename} />
      {nameState === "renamed" && <TitleField {...version} />}
    </div>
  );
}

function ShowKey({
  version,
  label,
  isShown,
  isPinned,
  nameState,
  onShow,
  onRename,
}: VersionKeyProps & { readonly onRename: () => void }) {
  return (
    <Button
      width="100%"
      xstyle={styles.name}
      label={label}
      size="sm"
      variant={isShown ? "secondary" : "ghost"}
      onClick={onShow}
    >
      <span className="flex min-w-0 items-center gap-2">
        <VersionPreview version={version} isPinned={isPinned} />
        <span
          className={`line-clamp-2 min-w-0 touch-manipulation pe-1 [overflow-wrap:anywhere] ${
            nameState === "renamed" ? "invisible" : ""
          }`}
          onDoubleClick={onRename}
        >
          <StudioEditableMark>{label}</StudioEditableMark>
        </span>
      </span>
    </Button>
  );
}

/** Takes another name for it, in the place of the one it has. */
function TitleField({
  version: { id },
  name,
  label,
  onNameState,
}: Omit<VersionKeyProps, "nameState">) {
  const t = useWords();
  const dispatch = useAtomSet(editActionAtom);
  return (
    <div className="absolute inset-y-0 start-16 end-1 flex items-center text-sm">
      <StudioInlineField
        label={t("version.title", { version: label })}
        value={name}
        onKeep={(text) => dispatch({ _tag: "title", version: id, text })}
        onLeave={() => onNameState("shown")}
      />
    </div>
  );
}
