import type { ReactNode } from "react";
import { useAtomValue } from "@effect/atom-react";
import { useState } from "react";
import { isSearchingAtom } from "../../search/search-atoms";
import { Spotlight } from "../pointing/Spotlight";

/** Has the search only while it is open, and the line around what it finds. */
export function WhileSearching({ children }: { children: ReactNode }) {
  const isOpen = useAtomValue(isSearchingAtom);
  // The window has to open after the line is there, to be over it.
  const [hasLine, setHasLine] = useState(false);
  return (
    <>
      <Spotlight onShown={() => setHasLine(true)} />
      {isOpen && hasLine && children}
    </>
  );
}
