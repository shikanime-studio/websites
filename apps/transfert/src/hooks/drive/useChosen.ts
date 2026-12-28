import { useState } from "react";

/** Which things of a list are chosen, by their ids. */
export function useChosen() {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set());
  return {
    chosen,
    choose: (id: string, isChosen: boolean) =>
      setChosen((current) => {
        const next = new Set(current);
        if (isChosen) next.add(id);
        else next.delete(id);
        return next;
      }),
    clear: () => setChosen(new Set()),
  };
}
