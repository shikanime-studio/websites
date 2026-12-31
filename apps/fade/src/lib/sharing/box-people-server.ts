import type { BoxMember, May } from "@shikanime-studio/boites-sdk/people";
import type { ProjectRole } from "@shikanime-studio/fade-sdk/roles";
import type { AppAway } from "@shikanime-studio/sdk/ask";
import type { Database } from "./shared-projects";
import {
  BoxPeopleAccess,
  BoxPeopleRpcs,
} from "@shikanime-studio/boites-sdk/people";
import { mayInProject } from "@shikanime-studio/fade-sdk/roles";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { and, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { Effect, Layer } from "effect";
import { projectMembers, projects } from "../../schema";

/**
 * What Boites asks about the files of a project. They are in a box with the id
 * of the project, in the room of its owner.
 */

export interface BoxPeopleOptions {
  readonly db: Database;
  /** Which app asks in its own name, if it may ask this. */
  readonly appOf: (headers: Headers) => Effect.Effect<string | null, AppAway>;
}

const mayWith = (role: ProjectRole): May => {
  if (mayInProject(role, { file: ["change"] })) return "change";
  return mayInProject(role, { file: ["add"] }) ? "add" : "look";
};

const memberOf = (db: Database, project: string, person: string) =>
  Effect.promise(async (): Promise<BoxMember | null> => {
    const owner = alias(projectMembers, "owner");
    const [found] = await db
      .select({ role: projectMembers.role, owner: owner.personId })
      .from(projectMembers)
      .innerJoin(
        owner,
        and(
          eq(owner.projectId, projectMembers.projectId),
          eq(owner.role, "owner"),
        ),
      )
      .where(
        and(
          eq(projectMembers.projectId, project),
          eq(projectMembers.personId, person),
        ),
      )
      .limit(1);
    return found ? { owner: found.owner, may: mayWith(found.role) } : null;
  });

const goneOf = (db: Database, boxes: readonly string[]) =>
  Effect.promise(async () => {
    const rows = await db.all<{ id: string }>(
      sql`select value as id from json_each(${JSON.stringify(boxes)})
        where value not in (select id from ${projects})`,
    );
    return rows.map(({ id }) => id);
  });

/** One call of Boites, in its own name. */
export const answerBoxPeople = (
  request: Request,
  { appOf, db }: BoxPeopleOptions,
): Promise<Response> =>
  answerRpc(
    BoxPeopleRpcs,
    Layer.merge(
      BoxPeopleRpcs.toLayer({
        memberOf: ({ box, person }) => memberOf(db, box, person),
        gone: ({ boxes }) => goneOf(db, boxes),
      }),
      Layer.succeed(BoxPeopleAccess, (answer, { headers }) =>
        Effect.gen(function* () {
          const app = yield* Effect.orDie(appOf(new Headers(headers)));
          return yield* app === null ? new NotAuthorized() : answer;
        }),
      ),
    ),
    request,
  );
