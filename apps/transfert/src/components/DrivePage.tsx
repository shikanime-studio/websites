import type { PreviewFile } from "@shikanime-studio/preview";
import type { Entry, FileEntry } from "@shikanime-studio/vfs";
import type { Folder } from "../lib/drive-atoms";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { BreadcrumbItem, Breadcrumbs } from "@astryxdesign/core/Breadcrumbs";
import { Button } from "@astryxdesign/core/Button";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { Link } from "@astryxdesign/core/Link";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Spinner } from "@astryxdesign/core/Spinner";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { PageShell, StudioPageHeader } from "@shikanime-studio/design";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import {
  FileThumbnail,
  formatBytes,
  PreviewLightbox,
} from "@shikanime-studio/preview";
import { Cause, Exit } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { FolderClosed, FolderPlus, Link2, Upload } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import {
  addFilesAtom,
  addingAtom,
  folderAtom,
  linkAtom,
  makeFolderAtom,
  removeAtom,
  usageAtom,
} from "../lib/drive-atoms";
import { messageOf } from "../lib/drive-message";
import { LinkReady } from "./LinkReady";
import { SignInButton } from "./SignInButton";

/** One folder of the drive, found by the ids on the way to it. */
export function DrivePage({ path }: { path: string }) {
  const result = useAtomValue(folderAtom(path));
  return (
    <PageShell className="grow">
      {AsyncResult.match(result, {
        onInitial: () => <Spinner label="Opening the drive" />,
        onFailure: ({ cause }) => <NoFolder error={Cause.squash(cause)} />,
        onSuccess: ({ value }) => <FolderView folder={value} path={path} />,
      })}
    </PageShell>
  );
}

function NoFolder({ error }: { error: unknown }) {
  const isDenied =
    error instanceof Object && "_tag" in error && error._tag === "Denied";
  return isDenied ? (
    <EmptyState
      actions={<SignInButton callbackURL="/drive" size="md" />}
      description="Sign in with an account that has one. Anyone can send files with a link."
      headingLevel={1}
      title="The drive is for a few people"
    />
  ) : (
    <EmptyState
      actions={<Button href="/drive" label="Open the drive" />}
      description={messageOf(error)}
      headingLevel={1}
      title="This folder did not open"
    />
  );
}

/** Runs a change, and says so when it did not work. */
function useReported() {
  const toast = useToast();
  return async (change: Promise<Exit.Exit<unknown, unknown>>) => {
    const exit = await change;
    if (Exit.isSuccess(exit)) return true;
    toast({ body: messageOf(Cause.squash(exit.cause)), type: "error" });
    return false;
  };
}

function FolderView({ folder, path }: { folder: Folder; path: string }) {
  const { entries } = folder;
  const id = folder.path.at(-1)?.id;
  const folders = entries.filter(({ kind }) => kind === "folder");
  const files = entries.filter((entry) => entry.kind === "file");
  const [removing, setRemoving] = useState<Entry | null>(null);
  const add = useAtomSet(addFilesAtom, { mode: "promiseExit" });
  const isAdding = useAtomValue(addingAtom) !== null;
  const reported = useReported();
  const addFiles = (files: readonly File[]) => {
    if (files.length > 0) void reported(add({ folder: id, files }));
  };

  return (
    <div
      className="flex flex-col gap-6"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        if (!isAdding) addFiles([...event.dataTransfer.files]);
      }}
    >
      <StudioPageHeader
        actions={
          <>
            <NewFolder folder={id} />
            <AddFiles onPick={addFiles} />
          </>
        }
        kicker="Drive"
        title={folder.path.at(-1)?.name ?? "Your files"}
      />
      {folder.path.length > 0 ? <Trail path={folder.path} /> : null}
      <Progress />
      {folders.length > 0 ? (
        <ul
          aria-label="Folders"
          className="m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2 lg:grid-cols-4"
        >
          {folders.map((entry) => (
            <li
              className="border-border bg-body flex min-w-0 items-center gap-2 border p-2"
              key={entry.id}
            >
              <FolderClosed aria-hidden className="size-4 shrink-0" />
              <Link
                className="min-w-0 grow truncate py-1"
                href={`/drive${path ? `/${path}` : ""}/${entry.id}`}
              >
                {entry.name}
              </Link>
              <EntryMenu entry={entry} onRemove={setRemoving} />
            </li>
          ))}
        </ul>
      ) : null}
      {files.length > 0 ? (
        <Files files={files} onRemove={setRemoving} />
      ) : null}
      {entries.length === 0 ? (
        <EmptyState
          description="Add files, or drop them here."
          title="Nothing here yet"
        />
      ) : null}
      <Usage />
      <Remove entry={removing} onClose={() => setRemoving(null)} />
    </div>
  );
}

function Trail({ path }: { path: readonly Entry[] }) {
  return (
    <Breadcrumbs label="Folders on the way">
      <BreadcrumbItem href="/drive">Your files</BreadcrumbItem>
      {path.map(({ id, name }, index) => (
        <BreadcrumbItem
          href={`/drive/${path
            .slice(0, index + 1)
            .map(({ id }) => id)
            .join("/")}`}
          isCurrent={index === path.length - 1}
          key={id}
        >
          {name}
        </BreadcrumbItem>
      ))}
    </Breadcrumbs>
  );
}

const addressOf = ({ id }: Entry) => `/api/drive/entries/${id}/file`;

function Files({
  files,
  onRemove,
}: {
  files: readonly FileEntry[];
  onRemove: (entry: Entry) => void;
}) {
  const [opened, open] = useWindowInAddress("open");
  const index = files.findIndex(({ id }) => id === opened);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set());
  const choose = (id: string, isChosen: boolean) =>
    setChosen((current) => {
      const next = new Set(current);
      if (isChosen) next.add(id);
      else next.delete(id);
      return next;
    });
  const previews = useMemo(
    () =>
      files.map((file): PreviewFile => ({
        name: file.name,
        size: file.size,
        // Another address for other contents, or the old picture stays.
        source: `${addressOf(file)}?preview&revision=${file.revision}`,
        downloadUrl: addressOf(file),
      })),
    [files],
  );
  return (
    <>
      <ul
        aria-label="Files"
        className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-4"
      >
        {files.map((file, at) => (
          <li
            className="border-border bg-body flex min-w-0 flex-col border"
            key={file.id}
          >
            <button
              aria-label={`Preview ${file.name}`}
              className="bg-surface relative block aspect-square w-full cursor-pointer overflow-hidden"
              onClick={() => open(file.id)}
              type="button"
            >
              <FileThumbnail file={previews[at]!} />
            </button>
            <div className="flex items-center gap-2 p-2">
              <CheckboxInput
                isLabelHidden
                label={`Choose ${file.name}`}
                onChange={(isChosen) => choose(file.id, isChosen)}
                value={chosen.has(file.id)}
              />
              <span className="flex min-w-0 grow flex-col">
                <span className="truncate text-sm">{file.name}</span>
                <span className="text-secondary font-mono text-xs">
                  {formatBytes(file.size)}
                </span>
              </span>
              <EntryMenu entry={file} onRemove={onRemove} />
            </div>
          </li>
        ))}
      </ul>
      <Chosen
        files={files.filter(({ id }) => chosen.has(id))}
        onClear={() => setChosen(new Set())}
      />
      <PreviewLightbox
        files={previews}
        onOpen={(at) => open(at === null ? null : (files[at]?.id ?? null))}
        open={index < 0 ? null : index}
      />
    </>
  );
}

/** What can be done with the files that are chosen, always in sight. */
function Chosen({
  files,
  onClear,
}: {
  files: readonly FileEntry[];
  onClear: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const makeLink = useAtomSet(linkAtom, { mode: "promiseExit" });
  const reported = useReported();
  const size = files.reduce((sum, file) => sum + file.size, 0);
  const done = () => {
    setUrl(null);
    onClear();
  };
  return (
    <>
      {files.length > 0 ? (
        <section
          aria-label="Chosen files"
          className="border-border bg-body sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 border p-3"
        >
          <span className="text-sm">
            {`${String(files.length)} chosen · ${formatBytes(size)}`}
          </span>
          <span className="flex gap-2">
            <Button label="Clear" onClick={onClear} variant="ghost" />
            <Button
              clickAction={async () => {
                const link = makeLink(files.map(({ id }) => id));
                if (!(await reported(link))) return;
                const exit = await link;
                if (Exit.isSuccess(exit)) setUrl(exit.value.url);
              }}
              icon={<Link2 className="size-4" />}
              label="Send a link"
              variant="primary"
            />
          </span>
        </section>
      ) : null}
      <Dialog
        isOpen={url !== null}
        onOpenChange={(isOpen) => (isOpen ? null : done())}
      >
        {url === null ? null : (
          <LinkReady again="Done" onAgain={done} url={url} />
        )}
      </Dialog>
    </>
  );
}

function EntryMenu({
  entry,
  onRemove,
}: {
  entry: Entry;
  onRemove: (entry: Entry) => void;
}) {
  return (
    <MoreMenu
      items={[
        ...(entry.kind === "file"
          ? [
              {
                label: "Download",
                onClick: () => window.location.assign(addressOf(entry)),
              },
            ]
          : []),
        { label: "Delete", onClick: () => onRemove(entry) },
      ]}
      label={`Actions for ${entry.name}`}
      size="sm"
      variant="ghost"
    />
  );
}

function Remove({
  entry,
  onClose,
}: {
  entry: Entry | null;
  onClose: () => void;
}) {
  const remove = useAtomSet(removeAtom, { mode: "promiseExit" });
  const reported = useReported();
  const [isRemoving, setIsRemoving] = useState(false);
  return (
    <AlertDialog
      actionLabel="Delete"
      description={
        entry?.kind === "folder"
          ? "It goes with everything in it, and can't be brought back here."
          : "It can't be brought back here."
      }
      isActionLoading={isRemoving}
      isOpen={entry !== null}
      onAction={async () => {
        if (!entry) return;
        setIsRemoving(true);
        await reported(remove(entry.id));
        setIsRemoving(false);
        onClose();
      }}
      onOpenChange={(isOpen) => (isOpen ? null : onClose())}
      title={`Delete ${entry?.name ?? ""}?`}
    />
  );
}

function AddFiles({ onPick }: { onPick: (files: readonly File[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const isAdding = useAtomValue(addingAtom) !== null;
  return (
    <>
      <input
        aria-label="Files to add"
        className="hidden"
        multiple
        onChange={(event) => {
          onPick([...(event.target.files ?? [])]);
          // So that the same file can be chosen again.
          event.target.value = "";
        }}
        ref={inputRef}
        type="file"
      />
      <Button
        icon={<Upload className="size-4" />}
        isLoading={isAdding}
        label="Add files"
        onClick={() => inputRef.current?.click()}
        variant="primary"
      />
    </>
  );
}

function NewFolder({ folder }: { folder: string | undefined }) {
  const [name, setName] = useState<string | null>(null);
  const make = useAtomSet(makeFolderAtom, { mode: "promiseExit" });
  const reported = useReported();
  const close = () => setName(null);
  const save = async () => {
    if (name && (await reported(make({ folder, name: name.trim() })))) close();
  };
  return (
    <>
      <Button
        icon={<FolderPlus className="size-4" />}
        label="New folder"
        onClick={() => setName("")}
        variant="secondary"
      />
      <Dialog
        isOpen={name !== null}
        onOpenChange={(isOpen) => (isOpen ? null : close())}
      >
        <Layout
          content={
            <LayoutContent>
              <div className="flex flex-col gap-4">
                <TextInput
                  hasAutoFocus
                  label="Name"
                  onChange={setName}
                  onEnter={() => void save()}
                  value={name ?? ""}
                />
                <Button
                  clickAction={save}
                  isDisabled={!name?.trim()}
                  label="Create"
                  variant="primary"
                  width="100%"
                />
              </div>
            </LayoutContent>
          }
          header={
            <DialogHeader
              onOpenChange={(isOpen) => (isOpen ? null : close())}
              title="New folder"
            />
          }
        />
      </Dialog>
    </>
  );
}

function Progress() {
  const adding = useAtomValue(addingAtom);
  if (!adding) return null;
  const { name, done, total } = adding;
  return (
    <ProgressBar
      formatValueLabel={() => `${String(done + 1)} of ${String(total)}`}
      hasValueLabel
      label={`Adding ${name}`}
      max={total}
      value={done}
    />
  );
}

function Usage() {
  const usage = AsyncResult.getOrElse(useAtomValue(usageAtom), () => null);
  if (!usage) return null;
  return (
    <ProgressBar
      formatValueLabel={() =>
        `${formatBytes(usage.used)} of ${formatBytes(usage.quota)}`}
      hasValueLabel
      label="Used"
      max={usage.quota}
      value={usage.used}
    />
  );
}
