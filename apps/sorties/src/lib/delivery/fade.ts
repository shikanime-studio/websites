import type { ProjectRelease } from "@shikanime-studio/sdk/project-releases";
import type { Permission } from "./transfert";
import { askApp } from "@shikanime-studio/sdk/ask";
import { ProjectRpcs, projectsPath } from "@shikanime-studio/sdk/project-calls";
import {
  FadeAway,
  FadeFull,
  NotAllowed,
  NotConnected,
} from "@shikanime-studio/sorties-sdk/contract";
import { Context, Effect, Layer, Schema } from "effect";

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

const isKnown = Schema.is(
  Schema.Union([NotConnected, NotAllowed, FadeFull, FadeAway]),
);
const isRefusal = Schema.is(Schema.Union([NotConnected, FadeAway]));
const asAway = (cause: unknown) => new FadeAway({ cause });

/** Fade at `site`, with the tokens of Accounts that `tokenOf` finds. */
export const fadeAt = ({
  site,
  tokenOf,
}: {
  readonly site: string;
  /** Fails when Accounts gives none, as after someone took it back. */
  readonly tokenOf: (permission: Permission) => Promise<string>;
}) => {
  const toFade = (permission: Permission) =>
    Effect.tryPromise({
      try: () => tokenOf(permission),
      catch: () => new NotConnected(),
    }).pipe(
      Effect.map((token) => ({
        ...{ url: `${site}${projectsPath}`, token },
        within: "5 seconds" as const,
      })),
    );

  return Layer.succeed(Fade, {
    make: (permission, project) =>
      Effect.flatMap(toFade(permission), (asked) =>
        askApp(ProjectRpcs, asked, (fade) => fade.make(project)),
      ).pipe(
        Effect.catchTags({
          NotAuthorized: () => new NotConnected(),
          NotAllowedInProject: () => new NotAllowed(),
          TooMany: () => new FadeFull(),
        }),
        Effect.mapError((error) => (isKnown(error) ? error : asAway(error))),
        Effect.asVoid,
      ),
    releases: (permission, project) =>
      Effect.flatMap(toFade(permission), (asked) =>
        askApp(ProjectRpcs, asked, (fade) => fade.releases({ project })),
      ).pipe(
        Effect.catchTags({
          NotAuthorized: () => new NotConnected(),
          // Its owner deleted it in Fade, or left it.
          ProjectNotFound: () => Effect.succeed([]),
        }),
        Effect.mapError((error) => (isRefusal(error) ? error : asAway(error))),
      ),
  });
};
