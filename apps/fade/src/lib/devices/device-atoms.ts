import type { DeviceId, DoorState } from "@shikanime-studio/vfs/device";
import { BrowserLock } from "@shikanime-studio/std/browser";
import { Unavailable } from "@shikanime-studio/vfs";
import { DeviceRoot, keepDoor } from "@shikanime-studio/vfs/device";
import { Effect } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { family, keepAlive, make, withRefresh } from "effect/reactivity/Atom";
import { isHandle } from "../projects/place";
import { madePlaceAtom } from "../projects/project-atoms";
import { keptOf } from "../projects/projects";
import { listProjects } from "../projects/projects-store";
import { openPlaceAtom } from "../ui-atoms";
import { doorAddress } from "./device-address";
import { askRoom } from "./device-calls";
import { deviceOf } from "./device-drive";
import { makeSharedFolders } from "./shared-folders";
import { thisDevice } from "./this-device";

/** Letting other devices of a person at the folders here, and looking there. */

const sources = Effect.map(listProjects, (projects) =>
  projects.flatMap((project) =>
    project.sources.map((source) => ({
      ...{ id: source.id, name: source.name, kept: keptOf(source) },
    })),
  ),
);

/** Looked up again when a project is made or opened, as its folder can be new. */
const foldersAtom = make((get) => {
  get(madePlaceAtom);
  get(openPlaceAtom);
  return Effect.map(sources, (all) => all.some(({ kept }) => isHandle(kept)));
});

/** Whether there is a folder to show. Without one, nobody has to come. */
const hasFoldersAtom = make((get) =>
  AsyncResult.getOrElse(get(foldersAtom), () => false),
);

/** One page of Fade is enough. The next one takes over when it is closed. */
const inTurn: <A, E, R>(
  step: Effect.Effect<A, E, R>,
) => Effect.Effect<A, E, R> = (step) =>
  "locks" in navigator
    ? BrowserLock.withLock(navigator.locks, "fade-door")(step)
    : step;

/** So many tries in a row that fail are not just a bad moment. */
const Patience = 4;

/** Whether the others can't find this one, though it keeps trying. */
export const isDoorStuckAtom = keepAlive(make(false));

/** Lets them in for as long as something mounts this. */
export const doorAtom = make((get) => {
  if (!get(hasFoldersAtom)) return Effect.void;
  const { registry } = get;
  const place = makeSharedFolders(
    Effect.mapError(
      sources,
      (cause) => new Unavailable({ message: String(cause) }),
    ),
  );
  const address = doorAddress(window.location.origin, thisDevice());
  let failed = 0;
  const onState = (state: DoorState) => {
    if (state === "open") failed = 0;
    if (state === "closed") failed += 1;
    registry.set(isDoorStuckAtom, failed >= Patience);
  };
  return keepDoor({
    ...{ connect: () => new WebSocket(address), place, onState },
  }).pipe(
    Effect.ensuring(Effect.sync(() => registry.set(isDoorStuckAtom, false))),
    inTurn,
  );
});

/** Another one can be opened while this one waits for it. */
const LookAgain = "5 seconds";

/** The others that are open now. Asked by what shows them. */
export const devicesAtom = withRefresh(
  make(
    Effect.map(
      askRoom((room) => room("devices", undefined)),
      (devices) => devices.filter(({ id }) => id !== thisDevice().id),
    ),
  ),
  LookAgain,
);

/** Connects to one, and tells how many folders it has to show. */
export const reachedAtom = family((id: DeviceId) =>
  make(
    Effect.gen(function* () {
      const { reach, vfs } = deviceOf(id);
      yield* reach;
      return (yield* vfs.list(DeviceRoot)).length;
    }),
  ),
);
