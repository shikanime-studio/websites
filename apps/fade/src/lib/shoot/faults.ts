import type { LucideIcon } from "lucide-react";
import type { MessageKey } from "../../i18n/messages";
import type { Findings } from "./shoot";
import { Droplet, EyeClosed } from "lucide-react";
import { hasClosedEyes, isBlurry } from "./quality";

/** What can spoil a photo, and how that is said and shown. */
interface Fault {
  readonly words: MessageKey;
  readonly Icon: LucideIcon;
  readonly isIn: (findings: Findings) => boolean;
}

const Faults: readonly Fault[] = [
  { words: "sort.mayBeBlurry", Icon: Droplet, isIn: isBlurry },
  { words: "sort.mayBeClosed", Icon: EyeClosed, isIn: hasClosedEyes },
];

export const faultsOf = (findings: Findings): readonly Fault[] =>
  Faults.filter(({ isIn }) => isIn(findings));
