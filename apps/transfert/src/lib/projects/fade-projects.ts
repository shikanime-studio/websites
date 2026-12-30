import type { Known, ProjectsOf } from "./project-folders";
import { askApp } from "@shikanime-studio/app/access/ask";
import {
  ProjectRpcs,
  projectsPath,
} from "@shikanime-studio/app/access/project-calls";
import { Unavailable } from "@shikanime-studio/vfs";
import { NotConnected } from "@shikanime-studio/vfs/drive";
import { Clock, Effect } from "effect";

/**
 * How long an answer of Fade counts. Every photo on a page is a request, so it
 * can't be asked each time. Who is removed loses the files after this.
 */
export const KeptMillis = 30 * 1000;
/** One server answers more people than this only by forgetting some. */
const MostKept = 1000;

export interface FadeProjects {
  readonly fadeSite: string;
  /** What people gave Transfert to see their projects, or null without it. */
  readonly tokenOf: (userId: string) => Promise<string | null>;
  /** Between requests. It holds answers only, and nothing of a request. */
  readonly kept: Map<string, Known>;
}

const away = () => new Unavailable({ message: "Fade did not answer." });

/** The projects of someone, as Fade says to who has their permission. */
export const projectsFrom =
  ({ fadeSite, tokenOf, kept }: FadeProjects): ProjectsOf =>
  (userId, { isFresh }) =>
    Effect.gen(function* () {
      const now = yield* Clock.currentTimeMillis;
      const last = kept.get(userId);
      const age = last ? now - last.askedAt : Infinity;
      if (last && !isFresh && age >= 0 && age < KeptMillis) return last;
      // Whatever happens next, the old answer is not to be used again.
      kept.delete(userId);
      const token = yield* Effect.tryPromise({
        try: () => tokenOf(userId),
        catch: away,
      });
      if (token === null) return yield* new NotConnected();
      const projects = yield* askApp(
        ProjectRpcs,
        { url: `${fadeSite}${projectsPath}`, token, within: "10 seconds" },
        (fade) => fade.list(),
      ).pipe(
        Effect.mapError((error) =>
          error._tag === "NotAuthorized" ? new NotConnected() : away(),
        ),
      );
      const known: Known = { projects, askedAt: now };
      if (kept.size >= MostKept) kept.clear();
      kept.set(userId, known);
      return known;
    });
