import { useState } from "react";
import { hasItsDayCome } from "../lib/sortie/sharing";

/** Whether it is the day of a sortie, as of when the page was opened. */
export function useHasCome(sortie: Parameters<typeof hasItsDayCome>[0]) {
  const [now] = useState(() => Date.now());
  return hasItsDayCome(sortie, now);
}
