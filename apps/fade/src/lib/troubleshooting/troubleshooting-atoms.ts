import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Finding } from "../compatibility/checks";
import type { Feature } from "../compatibility/features";
import type { Facts } from "./report";
import { Effect, Equal } from "effect";
import { getOrElse, isSuccess } from "effect/reactivity/AsyncResult";
import {
  keepAlive,
  make,
  withEquality,
  writable,
} from "effect/reactivity/Atom";
import { findingAtom } from "../compatibility/compatibility-atoms";
import { Features } from "../compatibility/features";
import { reportOf } from "../compatibility/report";
import { stepsIn } from "../edits/edit-graph";
import { activeEditsAtom, stackAtom } from "../edits/edits-atoms";
import { ownEffectsAtom } from "../effects/own-effect-atoms";
import { galleryFilesAtom, selectedItemAtom } from "../photos/gallery-atoms";
import { pluginsOffAtom } from "../plugins/plugin-atoms";
import { settingActionAtom, settingsAtom } from "../settings";
import { recorder } from "./recorder";
import { troubleReport } from "./report";
import { signsOf } from "./signs";

/** Whether the editor has the panel. */
export const isTroubleshootingAtom = writable(
  (get) => get(settingsAtom).troubleshooting === true,
  (ctx, value: boolean) =>
    ctx.set(settingActionAtom, { _tag: "set", id: "troubleshooting", value }),
);

/** How often it is read while someone looks: a slider draws far more often. */
const LookEvery = 500;

/** The record as it is, and nothing to do for it while nobody looks. */
export const recordAtom = make((get) => {
  const { record, listen } = recorder();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = listen(() => {
    timer ??= setTimeout(() => {
      timer = undefined;
      get.setSelf(record());
    }, LookEvery);
  });
  get.addFinalizer(() => {
    stop();
    clearTimeout(timer);
  });
  return record();
});

/** Work that hangs says nothing, so somebody has to look at the clock. */
const LookAgainEvery = 5000;

const clockAtom = (every: number) =>
  make((get) => {
    const timer = setInterval(() => get.setSelf(Date.now()), every);
    get.addFinalizer(() => clearInterval(timer));
    return Date.now();
  });

const nowAtom = clockAtom(LookAgainEvery);

/** What the graph of the last minute ends at, while someone looks at it. */
export const secondAtom = clockAtom(1000);

/** When the photo engine was last started again here, in milliseconds. */
export const restartedAtom = keepAlive(make(0));

/** What is wrong right now. */
export const signsAtom = make((get) =>
  signsOf(get(recordAtom), {
    ...{ now: get(nowAtom), loaded: performance.timeOrigin },
    restarted: get(restartedAtom),
  }),
).pipe(withEquality(Equal.equals));

export const clearRecordAtom = writable(
  () => null,
  (_ctx, _: void) => recorder().note({ _tag: "clear" }),
);

/** What the browser lets Fade store, or null where it does not tell. */
export const storageAtom = make(
  Effect.tryPromise(() => navigator.storage.estimate()).pipe(
    Effect.map(({ usage, quota }) =>
      usage === undefined || quota === undefined
        ? null
        : { used: usage, most: quota },
    ),
    Effect.orElseSucceed(() => null),
  ),
);

/** What works in this browser, as far as it was tried by now. */
const findingsAtom = make((get) => {
  const findings: Partial<Record<Feature, Finding>> = {};
  for (const feature of Features) {
    const finding = get(findingAtom(feature));
    if (isSuccess(finding)) findings[feature] = finding.value;
  }
  return findings;
});

/** What takes a moment to find out. Whoever offers the report mounts it. */
export const reportPartsAtom = make((get) => ({
  storage: get(storageAtom),
  findings: get(findingsAtom),
}));

/**
 * Everything there is to say, as a text for who helps. At once: Safari only
 * copies what is there at the press.
 */
export function reportNow(registry: AtomRegistry): string {
  const { storage, findings } = registry.get(reportPartsAtom);
  const photo = registry.get(selectedItemAtom);
  // Those that the filter hides too: an error can still name one.
  const files = registry.get(galleryFilesAtom);
  const facts: Facts = {
    screen: {
      ...{ width: innerWidth, height: innerHeight, ratio: devicePixelRatio },
    },
    cores: navigator.hardwareConcurrency,
    storage: getOrElse(storage, () => null),
    photo: photo
      ? {
          ...{ type: photo.mimeType ?? "unknown", bytes: photo.size },
          steps: stepsIn(registry.get(stackAtom)).length,
          versions: registry.get(activeEditsAtom)?.edits.versions.length ?? 0,
        }
      : null,
    photos: files.length,
    pluginsOff: registry.get(pluginsOffAtom).length,
    effectsAdded: registry.get(ownEffectsAtom).length,
  };
  return troubleReport({
    ...{ facts, record: recorder().record(), now: Date.now() },
    about: reportOf(navigator.userAgent, findings),
    names: files.flatMap(({ name, sidecars }) => [
      name,
      ...sidecars.map((sidecar) => sidecar.name),
    ]),
  });
}
