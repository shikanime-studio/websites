import type { Project } from "../../lib/projects/projects";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { ImageOff } from "lucide-react";
import { useAddPhotos } from "../../hooks/projects/useAddPhotos";
import { useWords } from "../../i18n/messages";
import { AddPhotos } from "./AddPhotos";
import { SourceList } from "./SourceList";

/** A project of which nothing can be shown, or that has nothing in it. */
export function EmptyProject({ project }: { project: Project }) {
  const t = useWords();
  const { add, isAdding } = useAddPhotos();
  const isEmpty = project.photos.length === 0;
  return (
    <div className="flex max-w-sm flex-col items-center gap-6 p-6">
      <EmptyState
        title={t(isEmpty ? "photos.noneIn" : "photos.unreadable", {
          name: project.name,
        })}
        icon={<ImageOff className="h-16 w-16 opacity-30" />}
      />
      {isEmpty ? (
        <AddPhotos isDisabled={isAdding} onPick={(one) => void add(one)} />
      ) : (
        <div className="w-full">
          <SourceList project={project} />
        </div>
      )}
    </div>
  );
}
