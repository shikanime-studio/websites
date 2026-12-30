import type { Cause } from "effect";
import type { CallError } from "../../hooks/useWhy";
import type { Failure } from "../../lib/failures";
import { FailureText } from "@shikanime-studio/foundation/failure-text";
import { useWords } from "../../i18n/messages";
import { failureOf } from "../../lib/failures";

/** Says why something is not there, in place of it. */
export function WhyText({ cause }: { cause: Cause.Cause<CallError> }) {
  const t = useWords();
  return (
    <FailureText cause={cause} own={(error: Failure) => t(failureOf(error))} />
  );
}
