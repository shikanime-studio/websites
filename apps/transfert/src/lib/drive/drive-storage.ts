import * as Copies from "@shikanime-studio/sdk/copies";
import { forgetRead, forgetWaiting, waitingHere } from "@shikanime-studio/vfs";
import { Effect } from "effect";

/**
 * What this browser keeps of the drives: how folders looked, copies of files,
 * and what waits to be sent. All of it belongs to one person.
 */

const Own = "own";
const OfProject = "project-";

/** What a drive is called here, by whose it is and the project it is of. */
export const driveName = (owner: string, project: string | null): string =>
  `${owner} ${project === null ? Own : `${OfProject}${encodeURIComponent(project)}`}`;

const projectIn = (place: string): string | null => {
  try {
    return decodeURIComponent(place.slice(OfProject.length));
  } catch (error) {
    // Not something that was encoded.
    if (error instanceof URIError) return null;
    throw error;
  }
};

/** Whom and what a name is of, or null when this app did not give it. */
export function readDriveName(name: string) {
  const [owner = "", place = ""] = name.split(" ");
  const project = place.startsWith(OfProject) ? projectIn(place) : null;
  return owner !== "" && driveName(owner, project) === name
    ? { owner, project }
    : null;
}

const isOf = (owner: string) => (name: string) =>
  readDriveName(name)?.owner === owner;

/** What waits of someone's, in each of the drives they used here. */
export const waitingOf = (owner: string) =>
  Effect.map(waitingHere, (found) =>
    found.flatMap(({ name, waiting }) => {
      const drive = readDriveName(name);
      return drive?.owner === owner
        ? [{ name, project: drive.project, waiting }]
        : [];
    }),
  );

/** For signing out: how much would be lost, and losing it. */
export const driveChangesOf = (owner: string) => ({
  count: Effect.map(waitingOf(owner), (drives) =>
    drives.reduce((sum, { waiting }) => sum + waiting.length, 0),
  ),
  forget: forgetWaiting(isOf(owner)),
});

/** The copies of the app, with those of its drives. */
export const copiesWithDrives = {
  ...Copies.device,
  forgetAll: Effect.andThen(
    Copies.device.forgetAll,
    forgetRead((name) => readDriveName(name) !== null),
  ),
};
