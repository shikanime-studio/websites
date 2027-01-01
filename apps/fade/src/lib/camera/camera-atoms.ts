import type { PhotoReader } from "@shikanime-studio/images/reader";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Failure } from "../failures";
import type { Arrival } from "./camera";
import { Companion as Page } from "@shikanime-studio/companion";
import { Effect, Layer, Queue, Ref, Schedule, Stream } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { keepAlive, make, runtime, writable } from "effect/reactivity/Atom";
import { layerWebSocketConstructorGlobal } from "effect/socket/Socket";
import { useCompanionAtom } from "../ask/accounts";
import { companionAtom } from "../ask/companion";
import { PAGE_POLICY } from "../config";
import { EditsStore } from "../edits/edits-store";
import { photoReaderLayer } from "../photos/photo-engine";
import { programKeyAtom } from "../program-key";
import { openedProjectAtom } from "../projects/project-atoms";
import { selectedNameAtom } from "../ui-atoms";
import { addCopy, copyOf, isFollowing, shownName } from "./arrival";
import { Camera } from "./camera";

/**
 * The camera on a cable, through the program on this computer. Each photo that
 * it takes goes in the open project. The program has a copy until then, so none
 * is lost when something fails here.
 */

type Tell = (camera: Camera) => Effect.Effect<void>;

const wantedAtom = keepAlive(make<"on" | "off">("off"));

/** Waits for photos from now on, or no longer. */
export const useCameraAtom = writable(
  () => null,
  (ctx, wanted: "on" | "off") => {
    ctx.set(wantedAtom, wanted);
    if (wanted === "on") ctx.set(useCompanionAtom, "on");
  },
);

/** Tries until it works, such as once there is room again. */
const untilDone = <A, R>(work: Effect.Effect<A, Failure, R>, tell: Tell) =>
  work.pipe(
    Effect.tapCause((cause) => tell(Camera.NotKept({ cause }))),
    Effect.retry(Schedule.spaced(PAGE_POLICY.round.waiting)),
    Effect.orDie,
  );

/** Keeps one photo, and shows it to who looks at the one before. */
const take = Effect.fnUntraced(function* (
  arrival: Arrival,
  last: Ref.Ref<string | null>,
  registry: AtomRegistry,
  tell: Tell,
) {
  const copy = yield* untilDone(copyOf(arrival), tell);
  if (!registry.get(openedProjectAtom)) yield* tell(Camera.NoProject());
  const follows = isFollowing(yield* Ref.get(last), registry);
  const name = yield* untilDone(addCopy(copy, registry), tell);
  if (name === null) return;
  const shown = yield* Effect.orElseSucceed(
    shownName(name, registry),
    () => null,
  );
  if (shown !== null && follows) registry.set(selectedNameAtom, shown);
  yield* Ref.set(last, shown ?? name);
});

const shoot = (secret: string) =>
  Page.shoot({
    ...{ port: PAGE_POLICY.companion.port, secret },
    largest: PAGE_POLICY.camera.largest,
  }).pipe(Stream.provide(layerWebSocketConstructorGlobal));

/** Listens to the camera for as long as the program is there. */
const listen = Effect.fnUntraced(function* (
  secret: string,
  registry: AtomRegistry,
  tell: Tell,
) {
  const last = yield* Ref.make<string | null>(null);
  const state = yield* Ref.make(Camera.Told({ state: { _tag: "searching" } }));
  const hear = Page.FromCamera.$match({
    State: (told) =>
      Effect.andThen(
        Ref.set(state, Camera.Told(told)),
        tell(Camera.Told(told)),
      ),
    LeftOut: ({ name }) => tell(Camera.LeftOut({ name })),
    Photo: ({ name, bytes, kept }) =>
      take({ name, bytes }, last, registry, tell).pipe(
        Effect.andThen(kept),
        Effect.andThen(Effect.flatMap(Ref.get(state), tell)),
      ),
  });
  yield* shoot(secret).pipe(
    Stream.runForEach(hear),
    Effect.ignore({ log: true }),
    Effect.andThen(Effect.sleep(PAGE_POLICY.round.companion)),
    Effect.forever,
  );
});

// The store is the one of the edit session, since they must take turns.
const cameraRuntime = runtime(Layer.merge(EditsStore.layer, photoReaderLayer));

const heardAtom = cameraRuntime.atom((get) => {
  const secret = get(programKeyAtom);
  if (secret === null) return Stream.empty;
  return Stream.callback<Camera, never, EditsStore | PhotoReader>((queue) =>
    listen(secret, get.registry, (camera) => Queue.offer(queue, camera)),
  );
});

/** Kept, so that photos still come when someone goes to another page. */
export const cameraAtom = keepAlive(
  make((get): Camera => {
    if (get(wantedAtom) === "off") return Camera.Off();
    const companion = get(companionAtom);
    if (companion._tag === "Off") return Camera.Off();
    if (companion._tag !== "Here") return Camera.NoProgram({ companion });
    return AsyncResult.getOrElse(get(heardAtom), () =>
      Camera.Told({ state: { _tag: "searching" } }),
    );
  }),
);
