import { useAtomValue } from "@effect/atom-react";
import { StudioPicture, StudioPictureLoading } from "@shikanime-studio/design";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { toolIcon } from "../../lib/icons";
import { coverAtom } from "../../lib/projects/project-atoms";

const ProjectIcon = toolIcon("project");

/**
 * The first photos: a large one, and two beside it. A ring is over them
 * while the project opens.
 */
export function ProjectCover({
  id,
  isOpening,
}: {
  id: string;
  isOpening: boolean;
}) {
  const cover = useAtomValue(coverAtom(id));
  const urls = AsyncResult.getOrElse(cover, () => []);
  const [first, ...others] = urls;
  return (
    <span className="border-border bg-card relative group-hover:border-border-strong flex aspect-3/2 gap-1 overflow-hidden border">
      {first ? (
        <StudioPicture
          alt=""
          className="animate-fade-in h-full min-w-0 flex-2 object-cover"
          src={first}
        />
      ) : AsyncResult.isInitial(cover) ? (
        <StudioPictureLoading />
      ) : (
        <span className="text-secondary flex flex-1 items-center justify-center">
          <ProjectIcon className="h-10 w-10 opacity-30" />
        </span>
      )}
      {others.length > 0 && (
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          {others.map((url) => (
            <StudioPicture
              key={url}
              alt=""
              className="min-h-0 w-full flex-1 object-cover"
              src={url}
            />
          ))}
        </span>
      )}
      {isOpening && (
        <span className="bg-card/70 absolute inset-0">
          <StudioPictureLoading />
        </span>
      )}
    </span>
  );
}
