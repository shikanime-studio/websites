import type { Subject } from "@shikanime-studio/app/access/subjects";
import { useSubjectFromAddress } from "../../hooks/useSubjectFromAddress";

/** Asks for the card of what the address names, while the form is there. */
export function FromSubject({ subject }: { subject: Subject }) {
  useSubjectFromAddress(subject);
  return null;
}
