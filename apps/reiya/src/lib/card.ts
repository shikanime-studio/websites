import type { Card } from "../rpc/contract";

/** Whether people make or review it, and it is not only something known about. */
export const isOffered = ({ reviewCount }: Pick<Card, "reviewCount">) =>
  reviewCount > 0;
