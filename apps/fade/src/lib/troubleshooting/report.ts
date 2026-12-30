import type { Pace, RecordOfFade } from "./record";
import type { Trouble } from "./trouble";
import { oldestOf, paceOf, spreadOf } from "./record";

/** What is open and what it runs on, without a name of anything. */
export interface Facts {
  readonly screen: {
    readonly width: number;
    readonly height: number;
    readonly ratio: number;
  };
  readonly cores: number;
  /** In bytes, as far as the browser tells. */
  readonly storage: { readonly used: number; readonly most: number } | null;
  /** The photo on screen. */
  readonly photo: {
    readonly type: string;
    readonly bytes: number;
    readonly steps: number;
    readonly versions: number;
  } | null;
  readonly photos: number;
  readonly pluginsOff: number;
  readonly effectsAdded: number;
}

/**
 * Errors whose own words come from the browser or the graphics card. What any
 * other says stays here, as it can quote a file, an address or an effect.
 */
const Plain: ReadonlySet<string> = new Set([
  "DrawFailed",
  "RangeError",
  "ReferenceError",
  "TypeError",
  "UnreadablePhoto",
]);

const Blanks = /\s+/g;

/** Even of those, not what the open photos are called. */
const withoutNames = (said: string, names: readonly string[]): string =>
  [...names]
    .filter((name) => name.length > 0)
    .sort((a, b) => b.length - a.length)
    .reduce((text, name) => text.replaceAll(name, "…"), said);

const megabytes = (bytes: number): string => `${(bytes / 1e6).toFixed(1)} MB`;
const millis = (time: number): string => `${Math.round(time)} ms`;

function troubleLine(
  { at, text, name, said, where, times }: Trouble,
  names: readonly string[],
): string {
  const words = [
    name,
    said !== undefined && name !== undefined && Plain.has(name)
      ? withoutNames(said, names).replaceAll(Blanks, " ")
      : undefined,
    where,
  ].filter((word) => word !== undefined);
  const often = times > 1 ? ` (${times} times)` : "";
  const time = new Date(at).toISOString();
  return `${time} ${[text, ...words].join(": ")}${often}`;
}

function factLines(facts: Facts): readonly string[] {
  const { screen, cores, storage, photo } = facts;
  return [
    `screen: ${screen.width} x ${screen.height}, at ${screen.ratio}`,
    `processor: ${cores} cores`,
    storage
      ? `storage: ${megabytes(storage.used)} of ${megabytes(storage.most)}`
      : "storage: not known",
    photo
      ? `photo: ${photo.type}, ${megabytes(photo.bytes)}, ${photo.steps} steps, ${photo.versions} versions`
      : "photo: none",
    `photos: ${facts.photos}`,
    `plugins: ${facts.pluginsOff} off, ${facts.effectsAdded} effects added`,
  ];
}

const paceLine = (pace: Pace | null): string =>
  pace
    ? `drags: ${Math.round(pace.framesPerSecond)} frames a second, stood still for ${millis(pace.longest)} at most`
    : "drags: none yet";

function workLines({ work, running }: RecordOfFade, now: number) {
  const lines = Array.from(work, ([name, { count, failed, failure, took }]) => {
    const spread = spreadOf(took);
    return [
      `${name}: ${count} times`,
      spread &&
        `${millis(spread.median)} usually, ${millis(spread.slowest)} at most`,
      failed > 0 && `${failed} failed (${failure})`,
    ]
      .filter(Boolean)
      .join(", ");
  });
  const oldest = oldestOf(running);
  return oldest
    ? [
        ...lines,
        `running: ${oldest.name}, for ${millis(Math.max(0, now - oldest.since))}`,
      ]
    : lines;
}

/**
 * How Fade is doing, for who helps, after what `about` says of the browser. In
 * English, whatever Fade is shown in, and without a word about what the photos
 * show or are called.
 */
export function troubleReport({
  about,
  facts,
  record,
  names,
  now,
}: {
  readonly about: string;
  readonly facts: Facts;
  readonly record: RecordOfFade;
  /** What the open photos are called. */
  readonly names: readonly string[];
  readonly now: number;
}): string {
  const { troubles } = record;
  return [
    about,
    ...["", "What is open", ...factLines(facts)],
    ...["", "How long things take", paceLine(paceOf(record.drags))],
    ...workLines(record, now),
    ...["", "What went wrong"],
    ...(troubles.length > 0
      ? troubles.map((trouble) => troubleLine(trouble, names))
      : ["nothing"]),
  ].join("\n");
}
