import type { Order } from "effect";

const collator = new Intl.Collator(undefined, { numeric: true });

/** `IMG_2` before `IMG_10`, by the rules of the language of the browser. */
export const natural: Order.Order<string> = (first, second) => {
  const order = collator.compare(first, second);
  if (order === 0) return 0;
  return order < 0 ? -1 : 1;
};
