import type { DeviceId, DoorState } from "@shikanime-studio/vfs/device";
import { BrowserKeyValueStore } from "@effect/platform-browser";
import { Unavailable } from "@shikanime-studio/vfs";
import { DeviceRoot, keepDoor } from "@shikanime-studio/vfs/device";
import { Effect, Schema } from "effect";
import {
  family,
  keepAlive,
  kvs,
  make,
  runtime,
  withRefresh,
} from "effect/reactivity/Atom";
import { keptOf } from "../projects/projects";
import { listProjects } from "../projects/projects-store";
import { doorAddress } from "./device-address";
import { askRoom } from "./device-calls";
import { deviceOf } from "./device-drive";
import { makeSharedFolders, readableFolders } from "./shared-folders";
import { thisDevice } from "./this-device";

/** Letting other devices of a person at the folders here, and looking there. */

/** Whether they may. Nothing is let in before the person says so. */
export const letsInAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerLocalStorage),
    key: "fade-devices",
    schema: Schema.Literals(["on", "off"]),
    defaultValue: () => "off" as const,
  }),
);

/** Whether they can find this one now. */
export const doorStateAtom = keepAlive(make<DoorState>("closed"));

const sources = Effect.map(listProjects, (projects) =>
  projects.flatMap((project) =>
    project.sources.map((source) => ({
      ...{ id: source.id, name: source.name, kept: keptOf(source) },
    })),
  ),
);

/** How many folders they would see now. */
export const sharedCountAtom = make(
  Effect.map(
    Effect.flatMap(sources, readableFolders),
    (folders) => folders.length,
  ),
);

/** Lets them in for as long as something mounts this, and they may. */
export const doorAtom = make((get) => {
  if (get(letsInAtom) === "off") return Effect.void;
  const { registry } = get;
  const place = makeSharedFolders(
    Effect.mapError(
      sources,
      (cause) => new Unavailable({ message: String(cause) }),
    ),
  );
  const address = doorAddress(window.location.origin, thisDevice());
  return keepDoor({
    connect: () => new WebSocket(address),
    place,
    onState: (state) => registry.set(doorStateAtom, state),
  });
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
