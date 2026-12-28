import type { FileEntry } from "@shikanime-studio/vfs";
import type { ProjectFolder } from "@shikanime-studio/vfs/drive";
import type { ReactNode } from "react";
import { Button } from "@astryxdesign/core/Button";
import { FileInput } from "@astryxdesign/core/FileInput";
import { useLocale } from "@astryxdesign/core/i18n";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react";
import { useOnlineOnly } from "@shikanime-studio/app/use-online-only";
import { StudioLoading } from "@shikanime-studio/design";
import { formatBytes } from "@shikanime-studio/preview/format-bytes";
import { Cause, Exit, Predicate } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import {
  allowUrl,
  folderAtoms,
  folderUrl,
  inFadeUrl,
  pictureUrl,
  SharedFolders,
  sharedFoldersAtom,
} from "../../lib/delivery/folder-atoms";
import { Client } from "../../rpc/client";
import { Panel } from "../Panel";

/**
 * The files of a sortie in the folder of its project. `weekly` is what who
 * can't have that folder gets instead, and `children` goes below it.
 */
export function FolderPanel({
  children,
  isMine,
  project,
  token,
  weekly,
}: {
  children: ReactNode;
  isMine: boolean;
  project: string;
  token: string;
  weekly: ReactNode;
}) {
  const t = useWords();
  const again = useAtomRefresh(sharedFoldersAtom);
  return AsyncResult.matchWithError(useAtomValue(sharedFoldersAtom), {
    onInitial: () => (
      <Panel label={t("files.title")}>
        <StudioLoading />
      </Panel>
    ),
    onDefect: () => <Silent onAgain={again} />,
    onError: ({ _tag }) =>
      _tag === "NotConnected" || _tag === "Denied" ? (
        <Allow />
      ) : (
        <Silent onAgain={again} />
      ),
    onSuccess: ({ value }) => {
      const folder = value.find(({ id }) => id === project);
      if (folder) {
        return (
          <>
            <Files folder={folder} token={token} />
            {children}
          </>
        );
      }
      return isMine ? <Missing token={token} /> : weekly;
    },
  });
}

function Silent({ onAgain }: { onAgain: () => void }) {
  const t = useWords();
  return (
    <Panel label={t("files.title")}>
      <p className="text-secondary text-sm">{t("folder.silent")}</p>
      <div>
        <Button
          label={t("folder.again")}
          onClick={onAgain}
          variant="secondary"
        />
      </div>
    </Panel>
  );
}

/** Not signed in to Transfert, or it may not see their projects yet. */
function Allow() {
  const t = useWords();
  return (
    <Panel label={t("files.title")}>
      <p className="text-secondary text-sm">{t("folder.allow")}</p>
      <div>
        <Button
          href={allowUrl(window.location.pathname)}
          label={t("folder.goToTransfert")}
          variant="secondary"
        />
      </div>
    </Panel>
  );
}

/** For who made it: the others can't do anything about it. */
function Missing({ token }: { token: string }) {
  const t = useWords();
  const toast = useToast();
  const onlineOnly = useOnlineOnly();
  const [isBusy, setIsBusy] = useState(false);
  const drop = useAtomSet(Client.mutation("dropFolder"), {
    mode: "promiseExit",
  });

  async function onDrop() {
    setIsBusy(true);
    const exit = await drop({
      payload: { token },
      reactivityKeys: [{ folder: [token] }, SharedFolders],
    });
    setIsBusy(false);
    if (Exit.isFailure(exit)) {
      toast({ body: t("folder.dropFailed"), type: "error" });
    }
  }

  return (
    <Panel label={t("files.title")}>
      <p className="text-secondary text-sm">{t("folder.missing")}</p>
      <div>
        <Button
          isLoading={isBusy}
          label={t("folder.drop")}
          {...onlineOnly}
          onClick={() => {
            void onDrop();
          }}
          variant="secondary"
        />
      </div>
    </Panel>
  );
}

function Files({ folder, token }: { folder: ProjectFolder; token: string }) {
  const t = useWords();
  const atoms = folderAtoms(folder.id);
  const result = useAtomValue(atoms.files);
  const again = useAtomRefresh(atoms.files);
  // What was there stays on the screen while it is asked again.
  const found = AsyncResult.getOrElse(result, () => null);
  if (!found) {
    return AsyncResult.isFailure(result) ? (
      <Silent onAgain={again} />
    ) : (
      <Panel label={t("files.title")}>
        <StudioLoading />
      </Panel>
    );
  }
  const { files, finished } = found;
  return (
    <>
      {finished.length > 0 ? (
        <Finished files={finished} project={folder.id} />
      ) : null}
      <Panel
        aside={<span className="studio-label">{files.length}</span>}
        label={t("files.title")}
      >
        {files.length === 0 ? (
          <p className="text-secondary text-sm">{t("files.none")}</p>
        ) : (
          <FileList files={files} />
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            href={inFadeUrl(folder.id)}
            label={t("folder.openInFade")}
            rel="noopener"
            target="_blank"
            variant="primary"
          />
          <Button
            href={folderUrl(folder.id)}
            label={t("files.open")}
            rel="noopener"
            target="_blank"
            variant="secondary"
          />
        </div>
        <p className="text-secondary text-xs">{t("files.who")}</p>
        <AddFiles canAdd={folder.canAdd} project={folder.id} token={token} />
      </Panel>
    </>
  );
}

function FileList({ files }: { files: readonly FileEntry[] }) {
  const t = useWords();
  const lang = useLocale();
  return (
    <ul
      aria-label={t("folder.files")}
      className="flex max-h-96 flex-col overflow-y-auto"
    >
      {files.map(({ id, name, size }) => (
        <li
          className="border-border flex items-center justify-between gap-3 border-b py-3"
          key={id}
        >
          <span className="min-w-0 truncate text-sm">{name}</span>
          <span className="text-secondary shrink-0 font-mono text-xs">
            {formatBytes(size, lang)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Finished({
  files,
  project,
}: {
  files: readonly FileEntry[];
  project: string;
}) {
  const t = useWords();
  return (
    <Panel
      aside={<span className="studio-label">{files.length}</span>}
      label={t("folder.finished")}
    >
      <div className="grid grid-cols-2 gap-px sm:grid-cols-3">
        {files.map((file) => (
          <a
            href={pictureUrl(project, file)}
            key={file.id}
            rel="noopener"
            target="_blank"
          >
            <img
              alt={file.name}
              className="aspect-square w-full object-cover"
              loading="lazy"
              src={pictureUrl(project, file)}
            />
          </a>
        ))}
      </div>
    </Panel>
  );
}

function AddFiles({
  canAdd,
  project,
  token,
}: {
  canAdd: boolean;
  project: string;
  token: string;
}) {
  const t = useWords();
  const toast = useToast();
  const onlineOnly = useOnlineOnly();
  const { adding, add } = folderAtoms(project);
  const isAdding = useAtomValue(adding);
  const put = useAtomSet(add, { mode: "promiseExit" });
  const tell = useAtomSet(Client.mutation("tellOfFiles"), {
    mode: "promiseExit",
  });

  async function onAdd(input: File | File[] | null) {
    const files = [input ?? []].flat();
    if (files.length === 0) return;
    const exit = await put(files);
    if (Exit.isFailure(exit)) {
      const isFull = Predicate.isTagged(Cause.squash(exit.cause), "Full");
      toast({
        body: t(isFull ? "folder.full" : "files.failed"),
        type: "error",
      });
      return;
    }
    // The files are there, even if nobody could be told.
    await tell({ payload: { token }, reactivityKeys: ["sorties"] });
    toast({ body: t("files.sent"), type: "info" });
  }

  return (
    <>
      <FileInput
        changeAction={onAdd}
        description={
          onlineOnly.tooltip ?? t(canAdd ? "folder.addHint" : "folder.onlyLook")
        }
        isDisabled={
          !canAdd || isAdding !== null || onlineOnly.isDisabled === true
        }
        isLoading={isAdding !== null}
        isMultiple
        label={t("folder.add")}
        mode="dropzone"
        onChange={() => {}}
        value={null}
      />
      <p aria-live="polite" className="text-secondary text-sm empty:hidden">
        {isAdding ? t("files.sending", { ...isAdding }) : null}
      </p>
    </>
  );
}
