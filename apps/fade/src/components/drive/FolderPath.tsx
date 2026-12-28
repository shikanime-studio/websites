import type { DriveFolder } from "../../lib/projects/place";
import { BreadcrumbItem, Breadcrumbs } from "@astryxdesign/core/Breadcrumbs";

/** The way down to the open folder. Each step on it leads back there. */
export function FolderPath({
  path,
  above,
  onPath,
}: {
  readonly path: readonly DriveFolder[];
  readonly above:
    | { readonly name: string; readonly open: () => void }
    | undefined;
  readonly onPath: (path: readonly DriveFolder[]) => void;
}) {
  return (
    <Breadcrumbs>
      {above && (
        <BreadcrumbItem onClick={above.open}>{above.name}</BreadcrumbItem>
      )}
      {path.map(({ drive, name }, index) => (
        <BreadcrumbItem
          key={drive}
          isCurrent={index === path.length - 1}
          onClick={() => onPath(path.slice(0, index + 1))}
        >
          {name}
        </BreadcrumbItem>
      ))}
    </Breadcrumbs>
  );
}
