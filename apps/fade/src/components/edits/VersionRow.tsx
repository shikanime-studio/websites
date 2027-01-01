import type { StudioListPlace } from "@shikanime-studio/design/list";
import type { ReactNode } from "react";
import type { SaidChange } from "../../i18n/edit-words";
import type { Version } from "../../lib/edits/edits";
import type { VersionExport } from "../../lib/edits/exports";
import type { NameState } from "./VersionKey";
import { useAtomSet } from "@effect/atom-react";
import { StudioContextMenu, StudioIconButton } from "@shikanime-studio/design";
import { Eye, Pencil } from "lucide-react";
import { useState } from "react";
import { useVersionActions } from "../../hooks/edits/useVersionActions";
import { useWords } from "../../i18n/messages";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { menuOf } from "../../lib/menu";
import { VersionAttribute } from "../../lib/pointing/marks";
import { ExportMark } from "./ExportMark";
import { VersionChanges } from "./VersionChanges";
import { VersionKey } from "./VersionKey";
import { VersionNote } from "./VersionNote";

interface VersionRowProps {
  readonly place: StudioListPlace;
  readonly version: Version;
  /** What it is called, to the reader. */
  readonly name: string;
  /** The same, with who made it. */
  readonly label: string;
  /** What changed in it, where its name does not say it. */
  readonly changes: readonly SaidChange[];
  readonly note: string;
  readonly exported: VersionExport | null;
  readonly isShown: boolean;
  readonly isPinned: boolean;
}

/** One version: shows, names, pins and forks it, and has a note. */
export function VersionRow({
  version,
  name,
  label,
  changes,
  note,
  exported,
  isShown,
  isPinned,
  place,
}: VersionRowProps) {
  const { id } = version;
  const t = useWords();
  const [noteState, setNoteState] = useState<"closed" | "open">("closed");
  const [nameState, setNameState] = useState<NameState>("shown");
  const dispatch = useAtomSet(editActionAtom);
  const show = () => dispatch({ _tag: "showVersion", version: id });
  const actions = useVersionActions({
    ...{ id, label, isPinned, noteState },
    onNote: () => setNoteState(noteState === "open" ? "closed" : "open"),
  });
  const rename = () => setNameState("renamed");
  const more = useMore({ isShown, show, rename });
  return (
    <li {...place} aria-current={isShown} {...{ [VersionAttribute]: id }}>
      <StudioContextMenu
        label={t("version.more", { version: label })}
        items={menuOf([...more, ...actions])}
      >
        <Frame isShown={isShown}>
          <VersionKey
            {...{ version, name, label, isShown, isPinned, nameState }}
            onShow={show}
            onNameState={setNameState}
          >
            <ActionKeys {...{ actions, isPinned, isShown }} />
          </VersionKey>
          <VersionChanges label={label} changes={changes} />
          {exported && <ExportMark {...exported} />}
          <VersionNote
            {...{ id, label, note, noteState }}
            onEdit={() => setNoteState("open")}
          />
        </Frame>
      </StudioContextMenu>
    </li>
  );
}

/** Around all of a version, in the color of what is chosen if it shows. */
function Frame({
  isShown,
  children,
}: Pick<VersionRowProps, "isShown"> & { readonly children: ReactNode }) {
  return (
    <div
      className={`group flex flex-col border py-1 ${
        isShown
          ? "border-accent-bg bg-card"
          : "hover:bg-muted border-transparent"
      }`}
    >
      {children}
    </div>
  );
}

/** What the menu has before the buttons: to see it, and to name it. */
function useMore({
  isShown,
  show,
  rename,
}: Pick<VersionRowProps, "isShown"> & {
  readonly show: () => void;
  readonly rename: () => void;
}) {
  const t = useWords();
  return [
    { label: t("version.show"), icon: Eye, isDisabled: isShown, run: show },
    { label: t("version.rename"), icon: Pencil, run: rename },
  ];
}

interface ActionKeysProps {
  readonly actions: ReturnType<typeof useVersionActions>;
  readonly isPinned: boolean;
  readonly isShown: boolean;
}

/** On the version that shows, and on the one a mouse or a key is at. */
function ActionKeys({ actions, isPinned, isShown }: ActionKeysProps) {
  return (
    <div
      className={`absolute end-1 bottom-0 flex ${
        isShown
          ? ""
          : // A finger would press what it can't see. It has the menu.
            "opacity-0 group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:invisible"
      }`}
    >
      {actions.map(({ id, label, icon: Icon, run }) => (
        <StudioIconButton
          key={id}
          icon={
            <Icon
              className={`h-4 w-4 ${id === "pin" && isPinned ? "fill-current" : ""}`}
            />
          }
          label={label}
          size="sm"
          variant="ghost"
          onClick={run}
        />
      ))}
    </div>
  );
}
