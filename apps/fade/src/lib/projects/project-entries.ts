import type { ProjectWithPeople } from "@shikanime-studio/fade-sdk/project";
import type { Project, Stamp } from "./projects";
import { Option } from "effect";
import { boxIdOf } from "../box/box-files";
import { deviceOfKind } from "../devices/device-drive";
import { isInDrive, kindOf } from "./place";
import { createProject, keptOf } from "./projects";

/**
 * The projects of a person: those of this device, and those that they are in
 * and that this device does not have. Nothing here asks anyone.
 */
export interface ProjectEntry {
  /** Of its address. */
  readonly id: string;
  readonly name: string;
  /** What this device has of it. */
  readonly local: Project | null;
  /** What the server knows of it, once it is asked. */
  readonly online: ProjectWithPeople | null;
}

/** Those that are not here come first: someone just joined one. */
export function entriesOf(
  projects: readonly Project[],
  online: readonly ProjectWithPeople[],
): readonly ProjectEntry[] {
  const byId = new Map(online.map((one) => [one.id, one]));
  const here = projects.map((local): ProjectEntry => {
    const known = byId.get(boxIdOf(local)) ?? null;
    const name = known?.name ?? local.name;
    return { id: local.id, name, local, online: known };
  });
  const had = new Set(projects.map(boxIdOf));
  const away = online
    .filter(({ id }) => !had.has(id))
    .map((one): ProjectEntry => ({
      ...{ id: one.id, name: one.name, local: null, online: one },
    }));
  return [...away, ...here];
}

/** Where its photos are. */
export type Whereabouts = "synced" | "here" | "drive" | "device";

export function whereIs({ local }: Pick<ProjectEntry, "local">): Whereabouts {
  if (!local || local.sync === "on") return "synced";
  const places = local.sources.map((source) => {
    const kept = keptOf(source);
    if (!kept || kept === "browser" || !isInDrive(kept)) return "here";
    return Option.isSome(deviceOfKind(kindOf(kept))) ? "device" : "drive";
  });
  const [first = "here"] = places;
  return places.every((place) => place === first) ? first : "here";
}

/** A project of the server on a device that has nothing of it yet. */
export const projectFromBox = (
  { id, name }: Pick<ProjectWithPeople, "id" | "name">,
  stamp: Stamp,
): Project => ({
  ...createProject(name, stamp),
  ...{ id, shared: id, sync: "on" },
});
