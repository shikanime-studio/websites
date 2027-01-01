import type { XmpDamaged } from "../../errors";
import type { Change } from "./write-notes";
import type { XmpValue } from "./write-xmp";
import { Result } from "effect";
import { changeBetween } from "./write-notes";
import { emptyXmp, encodeXmp, setXmp } from "./write-xmp";
import { damaged, decodeXmp, readXmp } from "./xmp";

/**
 * A long text that an app keeps in a packet of XMP, under a name of its own. All
 * that others wrote there stays as it is.
 */

export type TextName = Pick<XmpValue, "namespace" | "prefix" | "name">;

const textIn = (xml: string, { namespace, name }: TextName) =>
  Result.map(readXmp(xml), (values) => values.get(namespace + name) ?? null);

/** Nothing when the packet does not have it. */
export const textOfPacket = (
  bytes: Uint8Array,
  name: TextName,
): Result.Result<string | null, XmpDamaged> =>
  Result.flatMap(decodeXmp(bytes), (xml) => textIn(xml, name));

const withText = (xml: string, name: TextName, text: string) =>
  Result.gen(function* () {
    const value: XmpValue = { ...name, value: text, kind: "element" };
    const after = yield* setXmp(xml, [value]);
    // Nothing is written that could not be read again.
    if ((yield* textIn(after, name)) !== text) {
      return yield* Result.fail(damaged("The text could not be read again"));
    }
    return after;
  });

/** What to change in the packet so that it has this text. */
export const putInPacket = (
  bytes: Uint8Array,
  name: TextName,
  text: string,
): Result.Result<Change | null, XmpDamaged> =>
  Result.gen(function* () {
    const xml = yield* decodeXmp(bytes);
    if ((yield* textIn(xml, name)) === text) return null;
    return changeBetween(bytes, encodeXmp(yield* withText(xml, name, text)));
  });

/** A packet that says nothing but this text. */
export const packetWith = (
  name: TextName,
  text: string,
): Result.Result<Uint8Array<ArrayBuffer>, XmpDamaged> =>
  Result.map(withText(emptyXmp, name, text), encodeXmp);
