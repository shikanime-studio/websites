import type { AccessOptions } from "@shikanime-studio/foundation/access/token";
import type { Database } from "@shikanime-studio/platform";
import type { FilesPolicy } from "../policy";
import type { Asker } from "../sharing/shared-projects";
import * as Boxes from "@shikanime-studio/boites-sdk/boxes";
import {
  FilesAway,
  FilesNotAllowed,
  NoRoomForFiles,
} from "@shikanime-studio/fade-sdk/project";
import { mayInProject } from "@shikanime-studio/fade-sdk/roles";
import { findAccess } from "@shikanime-studio/foundation/access/token";
import { accessProviderOf } from "@shikanime-studio/sdk/scopes";
import { and, eq } from "drizzle-orm";
import { Effect } from "effect";
import { accounts } from "../../schema";
import { findProject } from "../sharing/shared-projects";

/**
 * The files of a project are in Boites, in a box with the id of the project and
 * in the room of its owner. Boites knows no projects: Fade checks who is in it,
 * and has a pass made with what its owner allowed.
 */

export interface ProjectFilesOptions extends FilesPolicy {
  readonly db: Database.Db;
  readonly auth: AccessOptions["auth"];
  /** Where Boites is. */
  readonly site: string;
}

const away = (cause: unknown) =>
  Effect.andThen(
    Effect.logError("The files of a project did not open:", cause),
    new FilesAway(),
  );

/** What the owner allowed, wherever they are now. */
const accessOf = Effect.fnUntraced(function* (
  { db, auth }: ProjectFilesOptions,
  owner: string,
) {
  const [allowed] = yield* Effect.promise(() =>
    db
      .select({ user: accounts.userId })
      .from(accounts)
      .where(
        and(
          eq(accounts.providerId, accessProviderOf("files")),
          eq(accounts.accountId, owner),
        ),
      )
      .limit(1),
  );
  const found = allowed
    ? yield* findAccess(
        { auth, db: () => db, accounts },
        "files",
        allowed.user,
      ).pipe(Effect.catch(away))
    : null;
  return found?.token ?? (yield* new FilesNotAllowed());
});

/** Asks Boites for the pass, and makes the box when it is not there. */
const askPass = Effect.fnUntraced(function* (
  { box, may }: { readonly box: string; readonly may: Boxes.May },
  { filesWithin }: FilesPolicy,
) {
  const boites = yield* Boxes.Boxes;
  const pass = boites.pass({ box, may });
  return yield* pass.pipe(
    Effect.catchTag("Denied", () =>
      Effect.andThen(boites.makeBox({ box }), pass),
    ),
    Effect.timeout(filesWithin),
    // An answer that makes no sense comes as a defect.
    Effect.catchDefect(away),
    Effect.catchIf(
      (error) => error._tag !== "Denied" && error._tag !== "FilesAway",
      away,
    ),
    Effect.catchTag("Denied", () => new NoRoomForFiles()),
  );
});

/** What lets someone in a project reach its files, as their role allows. */
export const openFiles = Effect.fnUntraced(function* (
  options: ProjectFilesOptions,
  asker: Asker,
  project: string,
) {
  const { id, owner, role } = yield* findProject(options.db, asker, project);
  const may = mayInProject(role, { photo: ["edit"] }) ? "change" : "look";
  const token = Effect.succeed(yield* accessOf(options, owner.id));
  return yield* askPass({ box: id, may }, options).pipe(
    Effect.provide(Boxes.layer({ site: options.site, token, isTraced: true })),
  );
});
