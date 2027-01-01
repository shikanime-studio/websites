import { Buffer } from "node:buffer";

/** PTP as cameras speak it over USB, for the stand-ins of `camera.ts`. */

export const Operation = {
  about: 0x1001,
  open: 0x1002,
  close: 0x1003,
  list: 0x1007,
  describe: 0x1008,
  fetch: 0x1009,
  read: 0x1015,
  set: 0x1016,
} as const;

export const Answer = {
  ok: 0x2001,
  unknownOperation: 0x2005,
  noSuchPhoto: 0x2009,
  noSuchSetting: 0x200a,
  busy: 0x2019,
} as const;

const Kind = { command: 1, data: 2, answer: 3, event: 4 } as const;
const Head = 12;

const packed = (bytes: number, values: readonly number[]) => {
  const packed = Buffer.alloc(bytes * values.length);
  values.forEach((value, index) =>
    packed.writeUIntLE(value, index * bytes, bytes),
  );
  return packed;
};
export const u8 = (...values: number[]) => packed(1, values);
export const u16 = (...values: number[]) => packed(2, values);
export const u32 = (...values: number[]) => packed(4, values);
export const all = (...parts: readonly Uint8Array[]) => Buffer.concat(parts);

/** Counted with the zero at its end. An empty one has none. */
export const text = (value: string) =>
  value === ""
    ? u8(0)
    : all(u8(value.length + 1), Buffer.from(`${value}\0`, "utf16le"));
const codes = (values: readonly number[]) =>
  all(u32(values.length), u16(...values));
export const handles = (values: readonly number[]) =>
  all(u32(values.length), u32(...values));

/** What a camera says that it is. */
export const about = (
  maker: string,
  model: string,
  operations: readonly number[],
) =>
  all(
    ...[u16(100), u32(6), u16(100), text(""), u16(0)],
    ...[codes(operations), codes([]), codes([]), codes([]), codes([])],
    ...[text(maker), text(model), text("1.00"), text("")],
  );

const Folder = 0x3001;
const Formats: Readonly<Record<string, number>> = {
  ARW: 0xb101,
  JPG: 0x3801,
  RAF: 0xb103,
};

/** What a camera says of a file, or of a folder when there is no file. */
export const description = (name: string, size = 0, isFolder = false) => {
  const format = isFolder
    ? Folder
    : (Formats[name.split(".").at(-1) ?? ""] ?? 0x3000);
  return all(
    ...[u32(0x1_0001), u16(format, 0), u32(size), u16(0), u32(0, 0, 0, 0, 0)],
    ...[u32(0, 0), u16(isFolder ? 1 : 0), u32(0, 0)],
    ...[text(name), text(""), text(""), text("")],
  );
};

const message = (
  kind: number,
  code: number,
  transaction: number,
  content: Uint8Array = u8(),
) =>
  all(u32(Head + content.length), u16(kind, code), u32(transaction), content);

/** What a camera says by itself. */
export const event = (code: number, ...about: readonly number[]) =>
  message(Kind.event, code, 0, u32(...about, 0, 0, 0).subarray(0, Head));

/** What a camera answers: a code alone, or data as well. */
export type Reply = number | Uint8Array;

export interface Asked {
  readonly code: number;
  readonly about: readonly number[];
}

/** Those that send something before they get an answer. */
const Sending: readonly number[] = [Operation.set];

const numbersIn = (content: Buffer) =>
  Array.from({ length: content.length / 4 }, (_, index) =>
    content.readUInt32LE(index * 4),
  );

/** Hears what comes in whatever parts, and says what the camera answers. */
export function speaking(reply: (asked: Asked) => Reply) {
  let heard = Buffer.alloc(0);
  let sending: Asked | null = null;
  const answer = (asked: Asked, transaction: number) => {
    const replied = reply(asked);
    const code = typeof replied === "number" ? replied : Answer.ok;
    const data =
      typeof replied === "number"
        ? []
        : [message(Kind.data, asked.code, transaction, replied)];
    return all(...data, message(Kind.answer, code, transaction));
  };
  const take = (whole: Buffer): Uint8Array => {
    const transaction = whole.readUInt32LE(8);
    if (whole.readUInt16LE(4) === Kind.data) {
      const asked = sending;
      sending = null;
      return asked ? answer(asked, transaction) : u8();
    }
    const asked = {
      code: whole.readUInt16LE(6),
      about: numbersIn(whole.subarray(Head)),
    };
    if (!Sending.includes(asked.code)) return answer(asked, transaction);
    sending = asked;
    return u8();
  };
  return (part: Uint8Array): Uint8Array => {
    heard = all(heard, part);
    const said: Uint8Array[] = [];
    while (heard.length >= Head && heard.length >= heard.readUInt32LE(0)) {
      const length = heard.readUInt32LE(0);
      said.push(take(heard.subarray(0, length)));
      heard = heard.subarray(length);
    }
    return all(...said);
  };
}
