import type { DriveAtoms } from "./drive-atoms";
import { projectPath } from "@shikanime-studio/vfs/drive";
import { createContext, use } from "react";
import { driveAtoms } from "./drive-atoms";

/** Whose files a page shows, and what can be done there. */
export interface DrivePlace {
  /** The project whose folder it is, or null in someone's own drive. */
  readonly project: string | null;
  /** The name of the project. The own drive goes without. */
  readonly title: string | null;
  /** The page of its first folder. */
  readonly address: string;
  /** Where the browser asks for the contents of its files. */
  readonly files: string;
  readonly canAdd: boolean;
  readonly atoms: DriveAtoms;
}

const DriveAddress = "/api/drive";

export const ownDrive: DrivePlace = {
  project: null,
  title: null,
  address: "/drive",
  files: DriveAddress,
  canAdd: true,
  atoms: driveAtoms(null),
};

export const projectPlace = (
  project: string,
  { title, canAdd }: Pick<DrivePlace, "canAdd" | "title">,
): DrivePlace => ({
  project,
  title,
  address: projectPath(project),
  files: `${projectPath(project)}${DriveAddress}`,
  canAdd,
  atoms: driveAtoms(project),
});

export const DrivePlaceContext = createContext<DrivePlace>(ownDrive);
export const useDrivePlace = () => use(DrivePlaceContext);
