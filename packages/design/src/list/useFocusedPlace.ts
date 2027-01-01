import type { FocusEvent } from "react";
import { useState } from "react";

/** Which thing of the list this is in. */
const placeOf = (list: Element, inside: Element): number | null => {
  const thing = Array.from(list.children).find((one) => one.contains(inside));
  const place = thing?.getAttribute("data-place");
  return place ? Number(place) : null;
};

/** What has the focus stays, or the keyboard would start over at the top. */
export function useFocusedPlace() {
  const [focused, setFocused] = useState<number | null>(null);
  return {
    focused,
    onFocus: ({ currentTarget, target }: FocusEvent) =>
      setFocused(placeOf(currentTarget, target)),
    onBlur: ({ currentTarget, relatedTarget, target }: FocusEvent) => {
      // What gets it next in the list has to be there still.
      const isInside =
        relatedTarget instanceof Node && currentTarget.contains(relatedTarget);
      // It keeps the focus while another window is in front.
      if (!isInside && target !== document.activeElement) setFocused(null);
    },
  };
}
