import type { Project } from "../../lib/projects/projects";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Layout, LayoutContent, LayoutFooter } from "@astryxdesign/core/Layout";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  PageShell,
  StudioFrame,
  StudioHeader,
  StudioLoading,
  StudioPageHeader,
  StudioWaiting,
} from "@shikanime-studio/design";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import * as stylex from "@stylexjs/stylex";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { Cause, Exit } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { ArrowLeft, Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useIsWide } from "../../hooks/useIsPhone";
import { usePlaceLinks } from "../../hooks/workspace/usePlaceLinks";
import { useWords } from "../../i18n/messages";
import { toolIcon } from "../../lib/icons";
import {
  coverAtom,
  deleteProjectAtom,
  isArrivingAtom,
  openProjectAtom,
  openSharedAtom,
  projectsAtom,
  renameProjectAtom,
} from "../../lib/projects/project-atoms";
import { countPhotos } from "../../lib/projects/projects";
import { openPlaceAtom, waitingFolderAtom } from "../../lib/ui-atoms";
import { AccountMenu } from "../AccountMenu";
import { CompatibilityNotice } from "../compatibility/CompatibilityNotice";
import { SharedProblem } from "../drive/SharedBrowser";
import { NewsMenu } from "../NewsMenu";
import { NewProject } from "./NewProject";

const ProjectIcon = toolIcon("project");

const styles = stylex.create({
  cover: { aspectRatio: "3 / 2" },
});

/** Where Fade begins: the projects, and making one. */
export function ProjectsPage() {
  const t = useWords();
  const isWide = useIsWide();
  const links = usePlaceLinks();
  const navigate = useNavigate();
  const { new: isCreating = false, shared } = useSearch({ from: "/projects" });
  const setIsArriving = useAtomSet(isArrivingAtom);
  useEffect(() => setIsArriving(false), [setIsArriving]);
  const place = useAtomValue(openPlaceAtom);
  const waiting = useAtomValue(waitingFolderAtom);
  const isOpen = place !== null || waiting !== null;
  const setIsCreating = (next: boolean) =>
    void navigate({
      to: "/projects",
      search: next ? { new: true } : {},
      replace: true,
    });
  const create = () => setIsCreating(true);

  return (
    <StudioFrame
      header={
        <StudioHeader
          actions={
            isOpen ? (
              <Button
                href="/"
                icon={<ArrowLeft className="h-4 w-4" />}
                isIconOnly={!isWide}
                label={t("fade.back")}
                size="sm"
                variant="secondary"
              />
            ) : null
          }
          brand={{ name: "Fade", href: "/projects", active: true }}
          links={isOpen ? links : []}
          news={<NewsMenu />}
          renderLink={(props) => <RouterLink {...props} />}
          settings="/settings"
          user={<AccountMenu />}
        />
      }
    >
      <PageShell>
        <StudioPageHeader
          title={t("fade.projects")}
          actions={
            <Button
              icon={<Plus className="h-4 w-4" />}
              label={t("project.new")}
              onClick={create}
              variant="primary"
            />
          }
        />
        <CompatibilityNotice />
        {shared !== undefined && <OpenShared key={shared} id={shared} />}
        <ProjectList />
        <NewProject isOpen={isCreating} onClose={() => setIsCreating(false)} />
      </PageShell>
    </StudioFrame>
  );
}

/** Opens the photos of a shared project, for who came here for them. */
function OpenShared({ id }: { id: string }) {
  const t = useWords();
  const [opening, open] = useAtom(openSharedAtom, { mode: "promiseExit" });
  const navigate = useNavigate();
  const start = useCallback(async () => {
    const exit = await open(id);
    if (Exit.isSuccess(exit)) void navigate({ to: "/", replace: true });
  }, [id, navigate, open]);
  useEffect(() => void start(), [start]);
  if (AsyncResult.isFailure(opening) && !opening.waiting) {
    return (
      <div className="mb-8">
        <SharedProblem cause={opening.cause} onAgain={() => void start()} />
      </div>
    );
  }
  return (
    <div className="mb-8">
      <StudioLoading label={t("shared.opening")} />
    </div>
  );
}

function ProjectList() {
  const t = useWords();
  const result = useAtomValue(projectsAtom);
  if (AsyncResult.isFailure(result)) {
    return <Banner status="error" title={t("project.listFailed")} />;
  }
  if (!AsyncResult.isSuccess(result)) {
    return <ProjectsLoading />;
  }
  if (result.value.length === 0) {
    return (
      <EmptyState
        title={t("project.none")}
        description={t("project.noneWhy")}
        icon={<ProjectIcon className="h-16 w-16 opacity-30" />}
      />
    );
  }
  return (
    <ul
      aria-label={t("fade.projects")}
      className="m-0 grid list-none grid-cols-1 gap-x-6 gap-y-10 p-0 sm:grid-cols-2 lg:grid-cols-3"
    >
      {result.value.map((project) => (
        <li key={project.id} className="min-w-0">
          <ProjectCard project={project} />
        </li>
      ))}
    </ul>
  );
}

/** The outline of a few projects, where they will be. */
function ProjectsLoading() {
  return (
    <StudioWaiting>
      <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <div key={index} className="flex flex-col gap-3">
            <Skeleton height="auto" index={index} xstyle={styles.cover} />
            <Skeleton height={18} index={index} width="60%" />
            <Skeleton height={14} index={index} width="40%" />
          </div>
        ))}
      </div>
    </StudioWaiting>
  );
}

function ProjectCard({ project }: { project: Project }) {
  const t = useWords();
  const { id, name, photos, editedAt } = project;
  const [opening, open] = useAtom(openProjectAtom, { mode: "promiseExit" });
  const [asks, setAsks] = useState<"rename" | "delete" | null>(null);
  const navigate = useNavigate();
  const toast = useToast();
  const date = new Date(editedAt).toLocaleDateString(
    formattingTag[useLanguage()],
    { dateStyle: "medium" },
  );

  const enter = async () => {
    const exit = await open(id);
    if (Exit.isSuccess(exit)) void navigate({ to: "/" });
    else if (!Cause.hasInterruptsOnly(exit.cause)) {
      toast({ body: t("project.openFailed", { name }), type: "error" });
    }
  };

  return (
    <article aria-label={name}>
      <button
        type="button"
        aria-label={t("project.open", { name })}
        className="group block w-full cursor-pointer border-0 bg-transparent p-0"
        disabled={opening.waiting}
        onClick={() => void enter()}
      >
        <Cover id={id} />
      </button>
      <div className="mt-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="m-0 truncate text-base font-medium">{name}</h2>
          <p className="text-secondary m-0 mt-0.5 text-sm">
            {t("project.summary", { count: countPhotos(photos), date })}
          </p>
        </div>
        <MoreMenu
          label={t("project.more", { name })}
          size="sm"
          items={[
            { label: t("project.rename"), onClick: () => setAsks("rename") },
            { label: t("project.delete"), onClick: () => setAsks("delete") },
          ]}
        />
      </div>
      <Rename
        isOpen={asks === "rename"}
        onClose={() => setAsks(null)}
        project={project}
      />
      <Delete
        isOpen={asks === "delete"}
        onClose={() => setAsks(null)}
        project={project}
      />
    </article>
  );
}

/** The first photos: a large one, and two beside it. */
function Cover({ id }: { id: string }) {
  const cover = useAtomValue(coverAtom(id));
  const urls = AsyncResult.getOrElse(cover, () => []);
  const [first, ...others] = urls;
  return (
    <span className="border-border bg-card group-hover:border-border-strong flex aspect-3/2 gap-1 overflow-hidden border">
      {first ? (
        <img
          alt=""
          className="animate-fade-in h-full min-w-0 flex-2 object-cover"
          src={first}
        />
      ) : AsyncResult.isInitial(cover) ? (
        <Skeleton />
      ) : (
        <span className="text-secondary flex flex-1 items-center justify-center">
          <ProjectIcon className="h-10 w-10 opacity-30" />
        </span>
      )}
      {others.length > 0 && (
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          {others.map((url) => (
            <img
              key={url}
              alt=""
              className="min-h-0 w-full flex-1 object-cover"
              src={url}
            />
          ))}
        </span>
      )}
    </span>
  );
}

interface AskProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly project: Project;
}

function Rename({ isOpen, onClose, project }: AskProps) {
  const t = useWords();
  return (
    <Dialog
      aria-label={t("project.renameTitle")}
      isOpen={isOpen}
      onOpenChange={(open) => (open ? null : onClose())}
      purpose="form"
    >
      {isOpen && <RenameForm onClose={onClose} project={project} />}
    </Dialog>
  );
}

function RenameForm({
  onClose,
  project: { id, name: before },
}: Omit<AskProps, "isOpen">) {
  const t = useWords();
  const [name, setName] = useState(before);
  const [renaming, rename] = useAtom(renameProjectAtom, {
    mode: "promiseExit",
  });
  const toast = useToast();
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        const exit = await rename({ id, name });
        if (Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause)) {
          toast({ body: t("project.renameFailed"), type: "error" });
        }
        onClose();
      }}
    >
      <Layout
        header={
          <DialogHeader
            title={t("project.renameTitle")}
            onOpenChange={(open) => (open ? null : onClose())}
          />
        }
        content={
          <LayoutContent>
            <TextInput
              label={t("project.name")}
              onChange={setName}
              value={name}
              width="100%"
            />
          </LayoutContent>
        }
        footer={
          <LayoutFooter>
            <Button
              isDisabled={name.trim() === ""}
              isLoading={renaming.waiting}
              label={t("project.rename")}
              type="submit"
              variant="primary"
            />
          </LayoutFooter>
        }
      />
    </form>
  );
}

function Delete({ isOpen, onClose, project }: AskProps) {
  const t = useWords();
  const [deleting, run] = useAtom(deleteProjectAtom, { mode: "promiseExit" });
  const toast = useToast();
  return (
    <AlertDialog
      actionLabel={t("project.delete")}
      description={t("project.deleteWhy")}
      isActionLoading={deleting.waiting}
      isOpen={isOpen}
      onAction={async () => {
        const exit = await run(project.id);
        if (Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause)) {
          toast({ body: t("project.deleteFailed"), type: "error" });
        }
        onClose();
      }}
      onOpenChange={(open) => (open ? null : onClose())}
      title={t("project.deleteTitle", { name: project.name })}
    />
  );
}
