import { useAtom } from "@effect/atom-react";
import * as Clipboard from "@effect/platform-browser/Clipboard";
import { Stream } from "effect";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { fn } from "effect/reactivity/Atom";
import { useState } from "react";
import { Copying, copying } from "./copying";

/** Copies what it is set to, at once: browsers ask for a click just before. */
const copyAtom = () =>
  fn((text: string) => Stream.provide(copying(text), Clipboard.layer));

/** Copies a text, and tells for a while whether it is on the clipboard. */
export function useCopy() {
  const [ownAtom] = useState(copyAtom);
  const [last, copy] = useAtom(ownAtom);
  return { state: getOrElse(last, () => Copying.Rest()), copy };
}
