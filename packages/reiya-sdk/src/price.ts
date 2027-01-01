import { Schema } from "effect";

const Amount = Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0));

/** What something costs, in the currency its maker asks for. */
export const Price = Schema.Struct({
  /**
   * "JPY". Any code goes: which ones a browser has a sign for depends on its
   * age, and the others are written as they are.
   */
  currency: Schema.String.check(Schema.isPattern(/^[A-Z]{3}$/)),
  from: Amount,
  /** The same as `from` when there is one price. */
  to: Amount,
}).check(
  Schema.makeFilter(
    ({ from, to }) => from <= to || "Expected the lowest price first",
  ),
);
export type PriceType = (typeof Price)["Type"];
