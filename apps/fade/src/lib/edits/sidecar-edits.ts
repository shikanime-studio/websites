import type { TextName } from "@shikanime-studio/images";
import type { PhotoEdits } from "./edits";
import {
  changed,
  packetWith,
  putInPacket,
  textOfPacket,
} from "@shikanime-studio/images";
import { Result, Schema } from "effect";
import { systemStamp } from "./edits";
import { mergeEdits } from "./edits-merge";
import {
  EditsUnreadable,
  fromWritten,
  parseJson,
  toWritten,
} from "./written-edits";

/**
 * The edits of a photo in the notes of the TIFF beside it. A photo can be in several
 * projects, and look different in each. A RAW and the JPEG of the same name
 * share that file, so it tells them apart by the names of their files.
 */

/** Whose edits they are. */
export interface Owner {
  /** The id of the project. */
  readonly project: string;
  /** What the photo is called in its folder. */
  readonly fileName: string;
}

export const EditsName: TextName = {
  namespace: "https://fade.shikanime.studio/ns/1.0/",
  ...{ prefix: "fade", name: "edits" },
};

/** What single edits say is not read: a newer Fade may have written them. */
const HeldSchema = Schema.Record(
  Schema.String,
  Schema.Record(Schema.String, Schema.Unknown),
);
type Held = typeof HeldSchema.Type;

const decodeHeld = Schema.decodeUnknownResult(HeldSchema);

const heldIn = (packet: Uint8Array) =>
  Result.gen(function* () {
    const text = yield* textOfPacket(packet, EditsName);
    if (text === null) return {} satisfies Held;
    const held = decodeHeld(yield* parseJson(text));
    return yield* Result.mapError(held, () => new EditsUnreadable());
  });

const NoChange = { offset: 0, length: 0, bytes: new Uint8Array() };

const own = <A>(of: Readonly<Record<string, A>>, key: string): A | undefined =>
  Object.hasOwn(of, key) ? of[key] : undefined;

/** JSON may hold these two as they are, and XML may not. */
const NotInXml = /[\uFFFE\uFFFF]/g;
const textOf = (held: Held): string =>
  JSON.stringify(held).replace(
    NotInXml,
    (unit) => `\\u${unit.charCodeAt(0).toString(16)}`,
  );

const withEdits = (held: Held, { project, fileName }: Owner, now: PhotoEdits) =>
  textOf({
    ...held,
    [project]: { ...own(held, project), [fileName]: toWritten(now) },
  });

const lastChange = ({ versions }: PhotoEdits): number =>
  Math.max(...versions.map(({ createdAt }) => createdAt));

/** The edits that the notes have for a photo, by whose they are. */
export interface SidecarEdits {
  readonly mine: PhotoEdits | null;
  /** The latest of a project that is not on this device. */
  readonly fromElsewhere: PhotoEdits | null;
}

export const editsInSidecar = (
  packet: Uint8Array,
  { project, fileName }: Owner,
  isHere: (project: string) => boolean,
) =>
  Result.gen(function* () {
    const held = yield* heldIn(packet);
    const written = own(own(held, project) ?? {}, fileName);
    const mine = written === undefined ? null : yield* fromWritten(written);
    const others = Object.entries(held)
      .filter(([other]) => other !== project && !isHere(other))
      .flatMap(([, photos]) => {
        // One that can't be read is not for this project to complain about.
        const read = fromWritten(own(photos, fileName));
        return Result.isSuccess(read) ? [read.success] : [];
      })
      .sort((a, b) => lastChange(b) - lastChange(a));
    return { mine, fromElsewhere: others[0] ?? null } satisfies SidecarEdits;
  });

/** The edits here, with those of the same photo and project in the notes. */
const joined = (held: Held, { project, fileName }: Owner, edits: PhotoEdits) =>
  Result.gen(function* () {
    const written = own(own(held, project) ?? {}, fileName);
    if (written === undefined) return edits;
    return mergeEdits(edits, yield* fromWritten(written), systemStamp);
  });

/** Notes with these edits, and with all that they said already. */
export const notesWith = (
  packet: Uint8Array | null,
  owner: Owner,
  edits: PhotoEdits,
) =>
  Result.gen(function* () {
    if (!packet)
      return yield* packetWith(EditsName, withEdits({}, owner, edits));
    const held = yield* heldIn(packet);
    const text = withEdits(held, owner, yield* joined(held, owner, edits));
    const change = yield* putInPacket(packet, EditsName, text);
    return changed(packet, change ?? NoChange);
  });
