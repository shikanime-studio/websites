import { useState } from "react";
import { asOf, momentOf } from "../lib/sortie/moment";

/** The time at which the page was opened. */
export function useOpenedAt(): number {
  const [now] = useState(() => Date.now());
  return now;
}

/** Where a sortie is in time, as of when the page was opened. */
export const useMoment = (sortie: Parameters<typeof momentOf>[0]) =>
  momentOf(sortie, useOpenedAt());

/** A sortie with what it is by now, which nobody has to say. */
export const useAsOfNow = <S extends Parameters<typeof asOf>[0]>(
  sortie: S,
): S => asOf<S>(sortie, useOpenedAt());
