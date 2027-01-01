import type { Asked, Reply } from "./ptp";
import {
  about,
  all,
  Answer,
  description,
  event,
  handles,
  Operation,
  text,
  u8,
  u16,
  u32,
} from "./ptp";

/** How cameras of each maker behave, with what makes them hard to speak with. */

export interface Shot {
  readonly name: string;
  readonly bytes: Uint8Array;
}

/** How a camera is now, which a test changes. */
export interface Condition {
  readonly model: string;
  readonly isBusy: boolean;
  /** Whether it only lends its card. */
  readonly isCard: boolean;
  /** All that it took, in turn. */
  readonly shots: readonly Shot[];
}

/** One connection to a camera, from the time that it is opened. */
export interface Talk {
  readonly reply: (asked: Asked) => Reply;
  /** What it says by itself after a shot. */
  readonly pressed: () => Uint8Array;
}

export interface Maker {
  readonly vendor: number;
  /** What it is called over USB. */
  readonly product: (model: string) => string;
  readonly talk: (now: () => Condition) => Talk;
}

const State = 0xd212;
const Priority = 0xd207;
const Folder = 1;
const First = 2;

/** Lists its photos, and tells nobody of a new one. */
const fujifilm: Maker = {
  vendor: 0x04cb,
  product: () => "USB PTP Camera",
  talk: (now) => {
    const described = new Set<number>();
    const describe = (handle: number): Reply => {
      if (handle === Folder) return description("DCIM", 0, true);
      const shot = now().shots[handle - First];
      if (!shot) return Answer.noSuchPhoto;
      // It lists a photo that it still writes.
      if (described.size === described.add(handle).size) {
        return description(shot.name, shot.bytes.length);
      }
      return Answer.busy;
    };
    const setting = (code: number) => {
      if (now().isCard || ![State, Priority].includes(code)) {
        return Answer.noSuchSetting;
      }
      return code === State ? u16(0) : Answer.ok;
    };
    return {
      pressed: () => u8(),
      reply: ({ code, about: [first = 0] }) => {
        if (code === Operation.about) {
          return about("FUJIFILM", now().model, Object.values(Operation));
        }
        if (code === Operation.open || code === Operation.close) {
          return Answer.ok;
        }
        if (now().isBusy) return Answer.busy;
        switch (code) {
          case Operation.read:
          case Operation.set:
            return setting(first);
          case Operation.list:
            return handles([
              Folder,
              ...now().shots.map((_, index) => index + First),
            ]);
          case Operation.describe:
            return describe(first);
          case Operation.fetch:
            return now().shots[first - First]?.bytes ?? Answer.noSuchPhoto;
          default:
            return Answer.unknownOperation;
        }
      },
    };
  },
};

const Connect = 0x9201;
const AboutMore = 0x9202;
const Settings = 0x9209;
const Ready = 0x8000;
const Place = 0xffffc001;
const Changed = 0xc203;
const Count = 0xd215;
const [Byte, Short, Text] = [2, 4, 0xffff];

/** All settings, with the count behind some others of each shape. */
const settings = (count: number) =>
  all(
    u32(4, 0),
    ...[u16(0x5005, Short), u8(1, 1), u16(2, 2), u8(2)],
    // Two lists, as newer ones have it.
    ...[u16(2, 2, 4), u16(3, 2, 4, 6)],
    ...[u16(0x500e, Byte), u8(1, 1, 0, 3), u8(1, 0, 9, 1)],
    ...[u16(0xd221, Text), u8(0, 2), text("A"), text(""), u8(0)],
    ...[u16(Count, Short), u8(0, 2), u16(0, count), u8(0)],
  );

/** Holds one photo at a time in one place, and crashes when asked too early. */
const sony: Maker = {
  vendor: 0x054c,
  product: (model) => model,
  talk: (now) => {
    let [taken, steps, asked] = [now().shots.length, 0, 0];
    let [isReady, isCrashed] = [false, false];
    /** How often it was looked at since a photo was fetched. */
    let looks: number | null = null;
    const look = () => {
      // The first time, it still shows the one that was fetched.
      if (looks !== null && looks++ > 0) {
        taken += 1;
        [looks, isReady] = [null, false];
      }
      const left = now().shots.length - taken;
      const count = isReady ? Ready + left : left;
      // It counts a photo before that can be read.
      isReady = left > 0;
      return settings(count);
    };
    const place = (handle: number) => {
      if (handle !== Place) return undefined;
      if (!isReady) isCrashed = true;
      return now().shots[taken];
    };
    const reply = (code: number, first: number): Reply => {
      switch (code) {
        case Connect:
          steps = first;
          return u8();
        case AboutMore:
          asked += 1;
          // Nothing, as long as it is not ready.
          return asked < 3 ? u8() : all(u16(300), u32(1), u16(Count), u32(0));
        case Settings:
          return steps === 3 ? look() : Answer.busy;
        case Operation.describe: {
          const shot = place(first);
          return shot
            ? description(shot.name, shot.bytes.length)
            : Answer.noSuchPhoto;
        }
        case Operation.fetch: {
          const shot = place(first);
          looks = 0;
          return shot?.bytes ?? Answer.noSuchPhoto;
        }
        default:
          return Answer.unknownOperation;
      }
    };
    return {
      pressed: () => event(Changed, Count),
      reply: ({ code, about: [first = 0] }) => {
        const { isBusy, isCard, model } = now();
        if (code === Operation.about) {
          const own = isCard ? [] : [Connect, AboutMore, Settings];
          const operations = [...Object.values(Operation), ...own];
          return about("Sony Corporation", model, operations);
        }
        if (code === Operation.open || code === Operation.close) {
          return Answer.ok;
        }
        return isBusy || isCrashed ? Answer.busy : reply(code, first);
      },
    };
  },
};

export const makers = { Fujifilm: fujifilm, Sony: sony } as const;
