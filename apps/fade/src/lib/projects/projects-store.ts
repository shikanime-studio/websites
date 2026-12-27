import type { Project } from "./projects";
import { Effect, Option, Schema } from "effect";
import { makeDatabase } from "../database";
import { projectFrom } from "./projects";

/** Where projects are kept: one record each, and the pictures on its card. */

const { ask, change } = makeDatabase("fade-projects", ["projects", "covers"]);

const isKept = typeof indexedDB !== "undefined";

/** All projects, with the one that was worked on last first. */
export const listProjects = Effect.gen(function* () {
  if (!isKept) return [];
  const records = yield* ask("projects", "readonly", (store) => store.getAll());
  if (!Array.isArray(records)) return [];
  const projects = records.flatMap((record) =>
    Option.toArray(projectFrom(record)),
  );
  const unread = records.length - projects.length;
  if (unread > 0) {
    yield* Effect.logWarning(`${unread} projects could not be read`);
  }
  return projects.sort((a, b) => b.editedAt - a.editedAt);
});

export const loadProject = (id: string) =>
  Effect.map(
    ask("projects", "readonly", (store) => store.get(id)),
    projectFrom,
  );

export const saveProject = (project: Project) =>
  ask("projects", "readwrite", (store) => store.put(project, project.id));

/** Changes a project as it is by now. Nothing when it is gone. */
export const changeProject = (
  id: string,
  update: (project: Project) => Project,
) =>
  Effect.map(
    change("projects", id, (record) =>
      Option.getOrUndefined(Option.map(projectFrom(record), update)),
    ),
    Option.fromUndefinedOr,
  );

/** The pictures on the card of a project, and which photos they are of. */
const CoverSchema = Schema.Struct({
  photos: Schema.Array(Schema.String),
  pictures: Schema.Array(Schema.instanceOf(Blob)),
});
export type Cover = typeof CoverSchema.Type;
const isCover = Schema.is(CoverSchema);

export const loadCover = (id: string) =>
  Effect.map(
    ask("covers", "readonly", (store) => store.get(id)),
    (cover) => (isCover(cover) ? cover : undefined),
  );

export const saveCover = (id: string, cover: Cover) =>
  ask("covers", "readwrite", (store) => store.put(cover, id));

export const forgetProject = (id: string) =>
  Effect.andThen(
    ask("projects", "readwrite", (store) => store.delete(id)),
    ask("covers", "readwrite", (store) => store.delete(id)),
  );
