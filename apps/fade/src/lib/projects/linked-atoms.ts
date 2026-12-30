import type { FnContext } from "effect/reactivity/Atom";
import { studioRpc } from "@shikanime-studio/sdk/rpc-client";
import {
  linkedFileUrl,
  LinkRpcs,
  linksPath,
} from "@shikanime-studio/transfert-sdk/links";
import { Unavailable } from "@shikanime-studio/vfs";
import { Effect, Layer, Option } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";
import { TRANSFERT_SITE } from "../config";
import { systemStamp } from "../edits/edits";
import { exportOptionsAtom } from "../export/export-atoms";
import {
  addTo,
  copiesOf,
  leaveOpened,
  NothingPicked,
  projectRuntime,
  show,
  withAdditions,
} from "./project-atoms";
import { createProject, projectForLink, withLink } from "./projects";
import { changeProject, listProjects, saveProject } from "./projects-store";

/** Photos behind a link of Transfert, copied into a project. */

/** With the cookies of Transfert, which knows by them who gave a password. */
const asPerson: typeof fetch = (input, init) =>
  fetch(input, { ...init, credentials: "include" });

const { call } = studioRpc(
  "fade/Links",
  LinkRpcs,
  () => asPerson,
  Layer.empty,
  `${TRANSFERT_SITE}${linksPath}`,
);

export interface LinkToTake {
  /** Its id in Transfert. */
  readonly link: string;
  /** The shared project that the photos are for, if any. */
  readonly shared: string | null;
}

/** How many photos are here already, while some are on their way. */
export const takingAtom = keepAlive(
  make<{ readonly done: number; readonly total: number } | null>(null),
);

const download = (link: string, position: number, name: string) =>
  Effect.tryPromise({
    try: async (signal) => {
      const address = linkedFileUrl(TRANSFERT_SITE, link, position);
      const answer = await asPerson(address, { signal });
      if (!answer.ok) throw new Error(`Transfert says ${answer.status}`);
      return new File([await answer.blob()], name);
    },
    catch: (cause) => new Unavailable({ message: String(cause) }),
  });

/**
 * Opens the project that has the photos of a link, and copies them there first
 * when they are in none. All of them come, or the project stays as it was.
 */
export const takeLinkAtom = projectRuntime.fn(
  Effect.fnUntraced(
    function* (wanted: LinkToTake, { registry }: FnContext) {
      const { link, shared } = wanted;
      const found = projectForLink(yield* listProjects, wanted);
      if (found?.isTaken) {
        yield* leaveOpened(registry);
        yield* show(found.project, registry);
        return found.project;
      }
      const { title, files } = yield* call((client) =>
        client("look", { id: link }),
      );
      const total = files.length;
      const photos = yield* Effect.forEach(
        files,
        ({ position, name }, done) => {
          registry.set(takingAtom, { done, total });
          return download(link, position, name);
        },
      );
      const additions = yield* copiesOf(photos);
      if (additions.every(({ files }) => files.length === 0)) {
        return yield* new NothingPicked();
      }
      yield* leaveOpened(registry);
      if (found) {
        yield* addTo(found.project.id, additions, registry);
        const after = yield* changeProject(found.project.id, (now) =>
          withLink(now, wanted),
        );
        const project = Option.getOrElse(after, () => found.project);
        yield* show(project, registry);
        return project;
      }
      const name = title ?? photos[0]?.name ?? "";
      const project = yield* withAdditions(
        withLink(
          createProject(name, systemStamp, registry.get(exportOptionsAtom)),
          { link, shared },
        ),
        additions,
        registry,
      );
      yield* saveProject(project);
      yield* show(project, registry);
      return project;
    },
    (taking, _, { registry }) =>
      Effect.ensuring(
        taking,
        Effect.sync(() => registry.set(takingAtom, null)),
      ),
  ),
);
