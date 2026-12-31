import { Schema, Struct } from "effect";

/**
 * What people pay for past what is free. Amounts are in millionths of a euro,
 * as whole numbers, since most uses cost less than a cent.
 */
export const microsPerEuro = 1_000_000;

/** What `units` of something cost, in millionths of a euro. */
interface Price {
  readonly units: number;
  readonly micros: number;
}

export const prices = {
  /** Neurons, Cloudflare's unit of AI work: €0.02 for 1,000 of them. */
  compute: { units: 1, micros: 20 },
  /** Bytes kept for a day: €0.001 a GB, so €0.03 for 30 days. */
  storage: { units: 1_000_000, micros: 1 },
} as const satisfies Record<string, Price>;

/** What is counted. */
export const MeterSchema = Schema.Literals(Struct.keys(prices));
export type Meter = (typeof MeterSchema)["Type"];

/** The most that is counted at once, so that every price is exact. */
export const mostUnits = 1e14;

export const UnitsSchema = Schema.Int.check(
  Schema.isBetween({ minimum: 1, maximum: mostUnits }),
);

/** What it costs, rounded up to a millionth of a euro. */
export const costOf = (meter: Meter, units: number): number => {
  const price = prices[meter];
  return Math.ceil((units * price.micros) / price.units);
};
