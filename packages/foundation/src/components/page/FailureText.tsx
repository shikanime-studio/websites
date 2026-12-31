import type { Cause } from "effect";
import type { Common } from "../../failure";
import { Text } from "@astryxdesign/core/Text";
import { useIsOnline } from "@shikanime-studio/design";
import { useLanguage, useStudioWords } from "@shikanime-studio/design/i18n";
import { Effect } from "effect";
import { useEffect } from "react";
import { logDefect, toWords } from "../../failure";

/** Says why something is not there, in place of it. */
export function FailureText<E>({
  cause,
  own,
}: {
  cause: Cause.Cause<E | Common>;
  /** The words for each error that only this feature has. */
  own: (error: E) => string;
}) {
  const words = useStudioWords();
  const language = useLanguage();
  const isOnline = useIsOnline();
  useEffect(() => {
    Effect.runFork(logDefect(cause));
  }, [cause]);
  return (
    <Text role="alert">
      {toWords(cause, own, { words, language, isOnline })}
    </Text>
  );
}
