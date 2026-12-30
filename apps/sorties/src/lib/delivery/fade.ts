import type { ProjectRelease } from "@shikanime-studio/fade-sdk/releases";
import type { AppAway } from "@shikanime-studio/sdk/ask";
import type { Permission } from "./transfert";
import * as Projects from "@shikanime-studio/fade-sdk/projects";
import {
  FadeAway,
  FadeFull,
  NotAllowed,
  NotConnected,
} from "@shikanime-studio/sorties-sdk/contract";
import { Context, Effect, Layer } from "effect";

/** The projects of Fade, in the name of the people who allowed it. */
export class Fade extends Context.Service<
  Fade,
  {
    /** Doing it again with the same id makes no second one. */
    readonly make: (
      permission: Permission,
      project: { readonly id: string; readonly name: string },
    ) => Effect.Effect<void, NotConnected | NotAllowed | FadeFull | FadeAway>;
    /** What was sent from it and can still be had, the latest first. */
    readonly releases: (
      permission: Permission,
      project: string,
    ) => Effect.Effect<readonly ProjectRelease[], NotConnected | FadeAway>;
  }
>()("@shikanime-studio/sorties/Fade") {}

/** Fade at `site`, with the tokens of Accounts that `tokenOf` finds. */
export const fadeAt = ({
  site,
  tokenOf,
}: {
  readonly site: string;
  /** Fails when Accounts gives none, as after someone took it back. */
  readonly tokenOf: (permission: Permission) => Promise<string>;
}) => {
  const tokenFor = (permission: Permission) =>
    Effect.tryPromise({
      try: () => tokenOf(permission),
      catch: () => new NotConnected(),
    });
  const refused = () => new NotConnected();
  const away = ({ cause }: AppAway) => new FadeAway({ cause });

  return Layer.effect(
    Fade,
    Effect.map(Projects.Projects, ({ make, releases }) => ({
      make: (permission, project) =>
        Effect.flatMap(tokenFor(permission), (token) =>
          make({ token, ...project }),
        ).pipe(
          Effect.catchTags({
            NotAuthorized: refused,
            NotAllowedInProject: () => new NotAllowed(),
            TooMany: () => new FadeFull(),
            AppAway: away,
          }),
          Effect.asVoid,
        ),
      releases: (permission, project) =>
        Effect.flatMap(tokenFor(permission), (token) =>
          releases({ token, project }),
        ).pipe(
          Effect.catchTags({
            NotAuthorized: refused,
            // Its owner deleted it in Fade, or left it.
            ProjectNotFound: () => Effect.succeed([]),
            AppAway: away,
          }),
        ),
    })),
  ).pipe(Layer.provide(Projects.layer({ site })));
};
