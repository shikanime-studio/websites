import type { PreviewFile } from "@shikanime-studio/preview";
import type { Entry, FileEntry } from "@shikanime-studio/vfs";
import type { Folder } from "../lib/drive/drive-atoms";
import type { DrivePlace } from "../lib/drive/drive-place";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { Link } from "@astryxdesign/core/Link";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { SignInButton, useStudioUser } from "@shikanime-studio/app/auth/client";
import {
  PageShell,
  StudioContentLoading,
  StudioPageHeader,
  StudioPath,
} from "@shikanime-studio/design";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import {
  FileThumbnail,
  formatBytes,
  PreviewLightbox,
} from "@shikanime-studio/preview";
import { Cause, Exit } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import {
  Aperture,
  FolderClosed,
  FolderPlus,
  Link2,
  Upload,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useIsNotConnected } from "../hooks/useIsNotConnected";
import { useWords } from "../i18n/messages";
import { FADE_SITE } from "../lib/config";
import { linkAtom } from "../lib/drive/drive-atoms";
import { messageOf } from "../lib/drive/drive-message";
import { DrivePlaceContext, useDrivePlace } from "../lib/drive/drive-place";
import { LinkReady } from "./LinkReady";
import { ConnectProjects, ProjectFolders } from "./ProjectFolders";

/** One folder of a drive or a project, found by the ids on the way to it. */
export function DrivePage({
  path,
  place,
}: {
  path: string;
  place: DrivePlace;
}) {
  const t = useWords();
  const result = useAtomValue(place.atoms.folder(path));
  const way = AsyncResult.isSuccess(result) ? result.value.path : [];
  return (
    <DrivePlaceContext value={place}>
      {path || place.project !== null ? <Trail path={way} /> : null}
      <PageShell className="grow">
        {AsyncResult.match(result, {
          onInitial: () => <StudioContentLoading label={t("drive.opening")} />,
          onFailure: ({ cause }) => <NoFolder error={Cause.squash(cause)} />,
          onSuccess: ({ value }) => <FolderView folder={value} path={path} />,
        })}
        {place.project === null && path === "" ? <ProjectFolders /> : null}
      </PageShell>
    </DrivePlaceContext>
  );
}

function NoFolder({ error }: { error: unknown }) {
  const t = useWords();
  const language = useLanguage();
  const { address, project } = useDrivePlace();
  const user = useStudioUser();
  const isDenied =
    error instanceof Object && "_tag" in error && error._tag === "Denied";
  const isProject = project !== null;
  const isNotConnected = useIsNotConnected();
  if (isDenied && isProject && user && isNotConnected) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="studio-heading">{t("projects.one")}</h1>
        <ConnectProjects address={address} />
      </div>
    );
  }
  return isDenied ? (
    <EmptyState
      actions={
        // Who is signed in was refused as who they are.
        user && isProject ? (
          <Button href="/projects" label={t("projects.all")} />
        ) : (
          <SignInButton callbackURL={address} size="md" />
        )
      }
      description={t(isProject ? "projects.deniedBody" : "drive.deniedBody")}
      headingLevel={1}
      title={t(isProject ? "projects.deniedTitle" : "drive.deniedTitle")}
    />
  ) : (
    <EmptyState
      actions={<Button href={address} label={t("drive.open")} />}
      description={t(...messageOf(error, language))}
      headingLevel={1}
      title={t("drive.noFolder")}
    />
  );
}

/** Runs a change, and says so when it did not work. */
function useReported() {
  const toast = useToast();
  const t = useWords();
  const language = useLanguage();
  return async (change: Promise<Exit.Exit<unknown, unknown>>) => {
    const exit = await change;
    if (Exit.isSuccess(exit)) return true;
    const message = messageOf(Cause.squash(exit.cause), language);
    toast({ body: t(...message), type: "error" });
    return false;
  };
}

function FolderView({ folder, path }: { folder: Folder; path: string }) {
  const t = useWords();
  const { entries } = folder;
  const id = folder.path.at(-1)?.id;
  const folders = entries.filter(({ kind }) => kind === "folder");
  const files = entries.filter((entry) => entry.kind === "file");
  const [removing, setRemoving] = useState<Entry | null>(null);
  const { address, atoms, canAdd, title } = useDrivePlace();
  const add = useAtomSet(atoms.addFiles, { mode: "promiseExit" });
  const isAdding = useAtomValue(atoms.adding) !== null;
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
        if (!isAdding && canAdd) addFiles([...event.dataTransfer.files]);
      }}
    >
      <StudioPageHeader
        actions={
          <>
            <OpenInFade />
            <NewFolder folder={id} />
            <AddFiles onPick={addFiles} />
          </>
        }
        title={folder.path.at(-1)?.name ?? title ?? t("drive.yourFiles")}
      />
      <Progress />
      {folders.length > 0 ? (
        <ul
          aria-label={t("drive.folders")}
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
                href={`${address}${path ? `/${path}` : ""}/${entry.id}`}
              >
                {entry.name}
              </Link>
              <EntryMenu entry={entry} onRemove={setRemoving} />
            </li>
          ))}
        </ul>
      ) : null}
      {files.length > 0 ? <Files files={files} onRemove={setRemoving} /> : null}
      {entries.length === 0 ? (
        <EmptyState
          description={t(canAdd ? "drive.emptyBody" : "projects.onlyLook")}
          title={t("drive.emptyTitle")}
        />
      ) : null}
      <Usage />
      <Remove entry={removing} onClose={() => setRemoving(null)} />
    </div>
  );
}

/** The folders above this one. Their names come with what is in it. */
function Trail({ path }: { path: readonly Entry[] }) {
  const t = useWords();
  const { address, title } = useDrivePlace();
  const own = { href: "/drive", label: t("drive.yourFiles") };
  const levels = [
    own,
    ...(title === null ? [] : [{ href: address, label: title }]),
    ...path.map(({ name }, index) => ({
      href: `${address}/${path
        .slice(0, index + 1)
        .map(({ id }) => id)
        .join("/")}`,
      label: name,
    })),
  ];
  // The first alone is no page of its own: the folder is not known yet.
  return levels.length > 1 ? (
    <StudioPath current={levels.at(-1)?.label} levels={levels.slice(0, -1)} />
  ) : (
    <StudioPath levels={levels} />
  );
}

/** Where the contents of a file are. */
const addressIn = (files: string, { id }: Entry) =>
  `${files}/entries/${id}/file`;

function Files({
  files,
  onRemove,
}: {
  files: readonly FileEntry[];
  onRemove: (entry: Entry) => void;
}) {
  const t = useWords();
  const language = useLanguage();
  const { files: source } = useDrivePlace();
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
      files.map((file): PreviewFile => {
        const address = addressIn(source, file);
        return {
          name: file.name,
          size: file.size,
          // Another address for other contents, or the old picture stays.
          source: `${address}?preview&revision=${file.revision}`,
          downloadUrl: address,
        };
      }),
    [files, source],
  );
  return (
    <>
      <ul
        aria-label={t("drive.files")}
        className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-4"
      >
        {files.map((file, at) => (
          <li
            className="border-border bg-body flex min-w-0 flex-col border"
            key={file.id}
          >
            <button
              aria-label={t("drive.preview", { name: file.name })}
              className="bg-surface relative block aspect-square w-full cursor-pointer overflow-hidden"
              onClick={() => open(file.id)}
              type="button"
            >
              <FileThumbnail file={previews[at]!} />
            </button>
            <div className="flex items-center gap-2 p-2">
              <CheckboxInput
                isLabelHidden
                label={t("drive.choose", { name: file.name })}
                onChange={(isChosen) => choose(file.id, isChosen)}
                value={chosen.has(file.id)}
              />
              <span className="flex min-w-0 grow flex-col">
                <span className="truncate text-sm">{file.name}</span>
                <span className="text-secondary font-mono text-xs">
                  {formatBytes(file.size, language)}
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
  const t = useWords();
  const language = useLanguage();
  const [url, setUrl] = useState<string | null>(null);
  const { project } = useDrivePlace();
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
          aria-label={t("drive.chosenFiles")}
          className="border-border bg-body sticky bottom-4 z-10 max-md:bottom-[calc(var(--studio-tabs-height)+env(safe-area-inset-bottom)+1rem)] flex flex-wrap items-center justify-between gap-3 border p-3"
        >
          <span className="text-sm">
            {t("drive.chosen", {
              count: files.length,
              size: formatBytes(size, language),
            })}
          </span>
          <span className="flex gap-2">
            <Button
              label={t("drive.clear")}
              onClick={onClear}
              variant="ghost"
            />
            <Button
              clickAction={async () => {
                const link = makeLink(files.map(({ id }) => id));
                if (!(await reported(link))) return;
                const exit = await link;
                if (Exit.isSuccess(exit)) setUrl(exit.value.url);
              }}
              icon={<Link2 className="size-4" />}
              // The files of a project are for its people alone.
              isDisabled={project !== null}
              {...(project !== null && { tooltip: t("projects.noLinks") })}
              label={t("drive.sendLink")}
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
          <LinkReady again={t("drive.done")} onAgain={done} url={url} />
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
  const t = useWords();
  const { files } = useDrivePlace();
  return (
    <MoreMenu
      items={[
        ...(entry.kind === "file"
          ? [
              {
                label: t("drive.download"),
                onClick: () => window.location.assign(addressIn(files, entry)),
              },
            ]
          : []),
        {
          label: t("drive.delete"),
          onClick: () => onRemove(entry),
          isDisabled: entry.isLocked === true,
        },
      ]}
      label={t("drive.actions", { name: entry.name })}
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
  const t = useWords();
  const { atoms } = useDrivePlace();
  const remove = useAtomSet(atoms.remove, { mode: "promiseExit" });
  const reported = useReported();
  const [isRemoving, setIsRemoving] = useState(false);
  return (
    <AlertDialog
      actionLabel={t("drive.delete")}
      description={t(
        entry?.kind === "folder" ? "drive.deleteFolder" : "drive.deleteFile",
      )}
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
      title={t("drive.deleteTitle", { name: entry?.name ?? "" })}
    />
  );
}

function AddFiles({ onPick }: { onPick: (files: readonly File[]) => void }) {
  const t = useWords();
  const inputRef = useRef<HTMLInputElement>(null);
  const { atoms, canAdd } = useDrivePlace();
  const isAdding = useAtomValue(atoms.adding) !== null;
  return (
    <>
      <input
        aria-label={t("drive.toAdd")}
        disabled={!canAdd}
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
        isDisabled={!canAdd}
        isLoading={isAdding}
        label={t("drive.add")}
        onClick={() => inputRef.current?.click()}
        variant="primary"
      />
    </>
  );
}

/** Fade opens the photos of a project, and sends finished ones back. */
function OpenInFade() {
  const t = useWords();
  const { project } = useDrivePlace();
  return project === null ? null : (
    <Button
      href={`${FADE_SITE}/projects?shared=${encodeURIComponent(project)}`}
      icon={<Aperture className="size-4" />}
      label={t("projects.openInFade")}
      variant="secondary"
    />
  );
}

function NewFolder({ folder }: { folder: string | undefined }) {
  const t = useWords();
  const [name, setName] = useState<string | null>(null);
  const { atoms, canAdd } = useDrivePlace();
  const make = useAtomSet(atoms.makeFolder, { mode: "promiseExit" });
  const reported = useReported();
  const close = () => setName(null);
  const save = async () => {
    if (name && (await reported(make({ folder, name: name.trim() })))) close();
  };
  return (
    <>
      <Button
        icon={<FolderPlus className="size-4" />}
        isDisabled={!canAdd}
        label={t("drive.newFolder")}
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
                  label={t("drive.name")}
                  onChange={setName}
                  onEnter={() => void save()}
                  value={name ?? ""}
                />
                <Button
                  clickAction={save}
                  isDisabled={!name?.trim()}
                  label={t("drive.create")}
                  variant="primary"
                  width="100%"
                />
              </div>
            </LayoutContent>
          }
          header={
            <DialogHeader
              onOpenChange={(isOpen) => (isOpen ? null : close())}
              title={t("drive.newFolder")}
            />
          }
        />
      </Dialog>
    </>
  );
}

function Progress() {
  const t = useWords();
  const { atoms } = useDrivePlace();
  const adding = useAtomValue(atoms.adding);
  if (!adding) return null;
  const { name, done, total } = adding;
  return (
    <ProgressBar
      formatValueLabel={() => t("drive.progress", { done: done + 1, total })}
      hasValueLabel
      label={t("drive.adding", { name })}
      max={total}
      value={done}
    />
  );
}

function Usage() {
  const t = useWords();
  const language = useLanguage();
  const { atoms } = useDrivePlace();
  const usage = AsyncResult.getOrElse(useAtomValue(atoms.usage), () => null);
  if (!usage) return null;
  return (
    <ProgressBar
      formatValueLabel={() =>
        t("drive.usage", {
          used: formatBytes(usage.used, language),
          quota: formatBytes(usage.quota, language),
        })
      }
      hasValueLabel
      label={t("drive.used")}
      max={usage.quota}
      value={usage.used}
    />
  );
}
