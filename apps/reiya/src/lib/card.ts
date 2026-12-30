import type { Card } from "@shikanime-studio/reiya-sdk/contract";

/** Whether someone makes or holds it, and it is not only something known about. */
export const isOffered = ({ status }: Pick<Card, "status">) =>
  status !== undefined;
