import type { Dock, Panel } from "./panels";
import { make } from "effect/reactivity/Atom";

export interface HeldPanel {
  readonly panel: Panel;
  /** Where it goes when it is let go: nowhere while it is over the photo. */
  readonly to: { readonly dock: Dock; readonly before?: Panel | undefined } | null;
}

/** The panel that is being dragged to another place. */
export const heldPanelAtom = make<HeldPanel | null>(null);
