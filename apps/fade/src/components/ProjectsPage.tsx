import type { Project } from "../lib/projects";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Layout, LayoutContent, LayoutFooter } from "@astryxdesign/core/Layout";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { Spinner } from "@astryxdesign/core/Spinner";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  PageShell,
  StudioFrame,
  StudioHeader,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { Cause, Exit } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { ArrowLeft, Plus, Settings } from "lucide-react";
import { useEffect, useState } from "react";
import { useIsWide } from "../hooks/useIsPhone";
import {
  coverAtom,
  deleteProjectAtom,
  isArrivingAtom,
  openProjectAtom,
  projectsAtom,
  renameProjectAtom,
} from "../lib/project-atoms";
import { countPhotos } from "../lib/projects";
import { openPlaceAtom, waitingFolderAtom } from "../lib/ui-atoms";
import { AccountMenu } from "./AccountMenu";
import { toolIcon } from "./icons";
import { NewProject } from "./NewProject";
import { photosText } from "./photos-text";

const ProjectIcon = toolIcon("project");

/** Where Fade begins: the projects, and making one. */
export function ProjectsPage() {
  const isWide = useIsWide();
  const navigate = useNavigate();
  const { new: isCreating = false } = useSearch({ from: "/projects" });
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
            <div className="flex items-center gap-2">
              {isOpen && (
                <Button
                  href="/"
                  icon={<ArrowLeft className="h-4 w-4" />}
                  isIconOnly={!isWide}
                  label="Back to photos"
                  size="sm"
                  variant="secondary"
                />
              )}
              <Button
                href="/settings"
                icon={<Settings className="h-4.5 w-4.5" />}
                isIconOnly
                label="Settings"
                size="sm"
                variant="ghost"
              />
            </div>
          }
          brand={{ name: "Fade", href: "/projects" }}
          renderLink={(props) => <RouterLink {...props} />}
          user={<AccountMenu />}
        />
      }
    >
      <PageShell>
        <StudioPageHeader
          title="Projects"
          actions={
            <Button
              icon={<Plus className="h-4 w-4" />}
              label="New project"
              onClick={create}
              variant="primary"
            />
          }
        />
        <ProjectList />
        <NewProject isOpen={isCreating} onClose={() => setIsCreating(false)} />
      </PageShell>
    </StudioFrame>
  );
}

function ProjectList() {
  const result = useAtomValue(projectsAtom);
  if (AsyncResult.isFailure(result)) {
    return (
      <Banner
        status="error"
        title="Fade can't read projects in this browser."
      />
    );
  }
  if (!AsyncResult.isSuccess(result)) {
    return <Spinner size="md" shade="subtle" />;
  }
  if (result.value.length === 0) {
    return (
      <EmptyState
        title="No projects yet"
        description="A project keeps the photos of a shoot together, with their edits. Your photos stay on this device, unless you sync them."
        icon={<ProjectIcon className="h-16 w-16 opacity-30" />}
      />
    );
  }
  return (
    <ul
      aria-label="Projects"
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

const dateText = (time: number): string =>
  new Date(time).toLocaleDateString("en", { dateStyle: "medium" });

function ProjectCard({ project }: { project: Project }) {
  const { id, name, photos, editedAt } = project;
  const [opening, open] = useAtom(openProjectAtom, { mode: "promiseExit" });
  const [asks, setAsks] = useState<"rename" | "delete" | null>(null);
  const navigate = useNavigate();
  const toast = useToast();

  const enter = async () => {
    const exit = await open(id);
    if (Exit.isSuccess(exit)) void navigate({ to: "/" });
    else if (!Cause.hasInterruptsOnly(exit.cause)) {
      toast({ body: `“${name}” could not be opened.`, type: "error" });
    }
  };

  return (
    <article aria-label={name}>
      <button
        type="button"
        aria-label={`Open ${name}`}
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
            {`${photosText(countPhotos(photos))}, edited ${dateText(editedAt)}`}
          </p>
        </div>
        <MoreMenu
          label={`More for ${name}`}
          size="sm"
          items={[
            { label: "Rename", onClick: () => setAsks("rename") },
            { label: "Delete", onClick: () => setAsks("delete") },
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
  const urls = AsyncResult.getOrElse(useAtomValue(coverAtom(id)), () => []);
  const [first, ...others] = urls;
  return (
    <span className="border-border bg-card group-hover:border-border-strong flex aspect-3/2 gap-1 overflow-hidden border">
      {first ? (
        <img
          alt=""
          className="h-full min-w-0 flex-2 object-cover"
          src={first}
        />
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
  return (
    <Dialog
      aria-label="Rename project"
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
          toast({ body: "The project could not be renamed.", type: "error" });
        }
        onClose();
      }}
    >
      <Layout
        header={
          <DialogHeader
            title="Rename project"
            onOpenChange={(open) => (open ? null : onClose())}
          />
        }
        content={
          <LayoutContent>
            <TextInput
              label="Name"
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
              label="Rename"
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
  const [deleting, run] = useAtom(deleteProjectAtom, { mode: "promiseExit" });
  const toast = useToast();
  return (
    <AlertDialog
      actionLabel="Delete"
      description="Its edits are deleted for good. The photos you chose stay where they are."
      isActionLoading={deleting.waiting}
      isOpen={isOpen}
      onAction={async () => {
        const exit = await run(project.id);
        if (Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause)) {
          toast({ body: "The project could not be deleted.", type: "error" });
        }
        onClose();
      }}
      onOpenChange={(open) => (open ? null : onClose())}
      title={`Delete “${project.name}”?`}
    />
  );
}
