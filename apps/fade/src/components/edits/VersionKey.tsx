import type { ReactNode } from "react";
import type { Version } from "../../lib/edits/edits";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { typographyVars } from "@astryxdesign/core/theme/tokens.stylex";
import { useAtomSet } from "@effect/atom-react";
import {
  StudioEditableMark,
  StudioInlineField,
} from "@shikanime-studio/design";
import * as stylex from "@stylexjs/stylex";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useId, useRef } from "react";
import { useWords } from "../../i18n/messages";
import { useMoment } from "../../i18n/moments";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { shortcuts } from "../../lib/shortcuts/shortcuts";
import { VersionPreview } from "./VersionPreview";

const styles = stylex.create({
  name: {
    height: "auto",
    justifyContent: "flex-start",
    minWidth: 0,
    paddingBlock: 0,
    fontFamily: typographyVars["--font-family-body"],
    letterSpacing: "normal",
    textAlign: "start",
    textTransform: "none",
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
  /** Its buttons, which lie over its lower end. */
  readonly children: ReactNode;
}

/** Shows a version. A double click on its name is to change that. */
export function VersionKey({
  nameState,
  children,
  ...version
}: VersionKeyProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { onNameState } = version;
  const rename = () => onNameState("renamed");
  // Elsewhere, the same key gives the chosen step another name.
  useHotkey(shortcuts.renameStep, rename, { target: ref });
  return (
    // The field lies over the name, so that nothing around it moves.
    <div ref={ref} className="relative flex">
      <ShowKey {...version} nameState={nameState} onRename={rename} />
      {children}
      {nameState === "renamed" && <TitleField {...version} />}
    </div>
  );
}

function ShowKey({
  version,
  label,
  isPinned,
  nameState,
  onShow,
  onRename,
}: Omit<VersionKeyProps, "children"> & { readonly onRename: () => void }) {
  const moment = useMoment();
  const timeId = useId();
  return (
    <>
      <Button
        aria-describedby={timeId}
        width="100%"
        xstyle={styles.name}
        label={label}
        size="sm"
        variant="ghost"
        onClick={onShow}
      >
        <span className="flex min-w-0 items-center gap-2">
          <VersionPreview version={version} isPinned={isPinned} />
          {/* The room under the name is for the time. */}
          <span className="flex min-h-12 min-w-0 flex-col pt-1 pb-6">
            <span
              className={`line-clamp-2 min-w-0 touch-manipulation pe-1 [overflow-wrap:anywhere] ${
                nameState === "renamed" ? "invisible" : ""
              }`}
              onDoubleClick={onRename}
            >
              <StudioEditableMark>{label}</StudioEditableMark>
            </span>
          </span>
        </span>
      </Button>
      {/* Beside the button, whose name is only what its version is called. */}
      <span
        id={timeId}
        className="pointer-events-none absolute start-17 bottom-1 flex"
      >
        <Text type="supporting" hasTabularNumbers>
          {moment(version.createdAt)}
        </Text>
      </span>
    </>
  );
}

/** Takes another name for it, in the place of the one it has. */
function TitleField({
  version: { id },
  name,
  label,
  onNameState,
}: Omit<VersionKeyProps, "children" | "nameState">) {
  const t = useWords();
  const dispatch = useAtomSet(editActionAtom);
  return (
    <div className="absolute top-0 start-16 end-1 flex text-sm">
      <StudioInlineField
        label={t("version.title", { version: label })}
        value={name}
        onKeep={(text) => dispatch({ _tag: "title", version: id, text })}
        onLeave={() => onNameState("shown")}
      />
    </div>
  );
}
