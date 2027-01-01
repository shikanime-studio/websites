/*
 * The bullets of the four casters. As in the game, a caster is known by the
 * shape first and the colour second.
 */

export const casters = ["reimu", "marisa", "cirno", "remilia"] as const;

export type Caster = (typeof casters)[number];

/** A bullet is a light: a colour around a white heart. */
export const looks: Record<Caster, { colour: string; shape: string }> = {
  // An amulet.
  reimu: { colour: "#ff3b30", shape: "M-5-8H5V8H-5Z" },
  // A star.
  marisa: {
    colour: "#ffd21f",
    shape:
      "M0-10L2.6-3.4L9.5-3.1L4.1 1.3L5.9 8.1L0 4.2L-5.9 8.1L-4.1 1.3L-9.5-3.1L-2.6-3.4Z",
  },
  // A shard.
  cirno: { colour: "#4fc3ff", shape: "M0-12L4 0L0 12L-4 0Z" },
  // A bat.
  remilia: {
    colour: "#ff2f6d",
    shape:
      "M0-3L2-6L3-2Q8-7 13-3Q9-2 9 2Q6 0 4 3Q2 2 0 6Q-2 2-4 3Q-6 0-9 2Q-9-2-13-3Q-8-7-3-2L-2-6Z",
  },
};

export interface Bullet {
  /** Where it flies, in turns of a circle. */
  readonly towards: number;
  /** How far it gets, from 0 to 1. */
  readonly far: number;
  /** When it starts, from 0 to 1. */
  readonly after: number;
  /** How much its way bends, in turns of a circle. */
  readonly bend: number;
}

const many = <T>(count: number, make: (index: number) => T): T[] =>
  Array.from({ length: count }, (_, index) => make(index));

const patterns: Record<Caster, () => Bullet[]> = {
  // Eight arms that turn as they open.
  reimu: () =>
    many(72, (i) => ({
      towards: (i % 8) / 8 + Math.floor(i / 8) * 0.014,
      far: 1,
      after: Math.floor(i / 8) / 14,
      bend: 0.12,
    })),
  // One broad beam up, and stars that spill from it.
  marisa: () =>
    many(84, (i) => ({
      towards: 0.75 + Math.sin(i * 2.4) * (i % 3 === 0 ? 0.19 : 0.035),
      far: 0.75 + (i % 5) * 0.08,
      after: i / 150,
      bend: 0,
    })),
  // Two fans with a gap in the middle, where she famously cannot hit.
  cirno: () =>
    many(66, (i) => ({
      towards:
        0.25 +
        (i % 2 === 0 ? 1 : -1) * (0.06 + (Math.floor(i / 2) % 11) * 0.04),
      far: 1,
      after: Math.floor(i / 22) / 6,
      bend: 0,
    })),
  // Rings that wheel against each other.
  remilia: () =>
    many(66, (i) => ({
      towards: (i % 22) / 22,
      far: 1 - Math.floor(i / 22) * 0.12,
      after: Math.floor(i / 22) / 7,
      bend: Math.floor(i / 22) % 2 === 0 ? 0.2 : -0.2,
    })),
};

export const patternOf = (caster: Caster): Bullet[] => patterns[caster]();

export interface Placed {
  readonly left: number;
  readonly top: number;
  readonly turned: number;
  readonly light: number;
}

/** How fast a bullet lights up, and goes out at the end of its way. */
const glow = { up: 8, out: 3 } as const;

/** Where a bullet is at `time`, from 0 to 1, or nothing when it isn't there. */
export function placeOf(
  { towards, far, after, bend }: Bullet,
  time: number,
  radius: number,
): Placed | undefined {
  const own = (time - after) / (1 - after);
  if (own <= 0 || own >= 1) return undefined;
  const angle = (towards + bend * own) * Math.PI * 2;
  const away = own * far * radius;
  return {
    left: Math.cos(angle) * away,
    top: Math.sin(angle) * away,
    turned: angle + Math.PI / 2,
    light: Math.min(1, own * glow.up, (1 - own) * glow.out),
  };
}
