import { pageTitle } from "@shikanime-studio/foundation/head";
import { useEffect } from "react";

/** Names the tab after something that only the device knows, while it is open. */
export function useTabTitle(name: string) {
  useEffect(() => {
    const before = document.title;
    const title = pageTitle(name, "Fade");
    document.title = title;
    return () => {
      // The next page may have named it by now.
      if (document.title === title) document.title = before;
    };
  }, [name]);
}
