import type { NewProject } from "@shikanime-studio/app/access/projects";
import type { SeatChange } from "./seats";
import type { Permission } from "./transfert";
import {
  PersonNotFound,
  ProjectNotFound,
  ProjectsApi,
  TooMany,
} from "@shikanime-studio/app/access/projects";
import { Context, Effect, Layer, Schema } from "effect";
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http";
import { HttpApiClient } from "effect/http-api";
import { AccountsAway, NotConnected } from "../../rpc/contract";

type Refusal = NotConnected | AccountsAway;

/** The projects of Accounts, in the name of the people who allowed it. */
export class Projects extends Context.Service<
  Projects,
  {
    /** Doing it again with the same id makes no second one. */
    readonly make: (
      permission: Permission,
      project: NewProject & { readonly id: string },
    ) => Effect.Effect<void, Refusal | TooMany>;
    /** Gives someone a role in it, or takes them out. */
    readonly seat: (
      permission: Permission,
      project: string,
      change: SeatChange,
    ) => Effect.Effect<
      void,
      Refusal | TooMany | ProjectNotFound | PersonNotFound
    >;
    /** Deletes it, for everyone in it. */
    readonly remove: (
      permission: Permission,
      project: string,
    ) => Effect.Effect<void, Refusal | ProjectNotFound>;
  }
>()("@shikanime-studio/sorties/Projects") {}

const isKnown = Schema.is(
  Schema.Union([
    NotConnected,
    AccountsAway,
    TooMany,
    ProjectNotFound,
    PersonNotFound,
  ]),
);
const asAway = (cause: unknown) => new AccountsAway({ cause });

/** Accounts at `site`, with its tokens that `tokenOf` finds. */
export const projectsAt = ({
  site,
  tokenOf,
}: {
  readonly site: string;
  /** Fails when Accounts gives none, as after someone took it back. */
  readonly tokenOf: (permission: Permission) => Promise<string>;
}) => {
  const api = (permission: Permission) =>
    Effect.tryPromise({
      try: () => tokenOf(permission),
      catch: () => new NotConnected(),
    }).pipe(
      Effect.flatMap((bearer) =>
        HttpApiClient.make(ProjectsApi, {
          baseUrl: site,
          transformClient: HttpClient.mapRequest(
            HttpClientRequest.bearerToken(bearer),
          ),
        }),
      ),
      Effect.provide(FetchHttpClient.layer),
    );
  const refused = {
    NotAuthorized: () => new NotConnected(),
    // The project is of someone else by now.
    NotAllowedInProject: () => new ProjectNotFound(),
  };

  return Layer.succeed(Projects, {
    make: (permission, payload) =>
      Effect.flatMap(api(permission), (client) =>
        client.make({ payload }),
      ).pipe(
        Effect.timeout("5 seconds"),
        Effect.catchTag("NotAuthorized", () => new NotConnected()),
        Effect.mapError((error) => (isKnown(error) ? error : asAway(error))),
        Effect.asVoid,
      ),
    seat: (permission, project, { person, role }) =>
      Effect.flatMap(api(permission), (client) =>
        role === null
          ? client.removePerson({ params: { project, person } })
          : client.setRole({ params: { project, person }, payload: { role } }),
      ).pipe(
        Effect.timeout("5 seconds"),
        Effect.catchTags(refused),
        Effect.mapError((error) => (isKnown(error) ? error : asAway(error))),
      ),
    remove: (permission, project) =>
      Effect.flatMap(api(permission), (client) =>
        client.remove({ params: { project } }),
      ).pipe(
        Effect.timeout("5 seconds"),
        Effect.catchTags(refused),
        Effect.mapError((error) => (isKnown(error) ? error : asAway(error))),
      ),
  });
};
