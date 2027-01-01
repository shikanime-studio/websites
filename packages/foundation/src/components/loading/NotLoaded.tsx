import type { ComponentProps } from "react";
import { Button } from "@astryxdesign/core/Button";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { FailureText } from "../page/FailureText";

export interface NotLoadedProps<E> extends ComponentProps<
  typeof FailureText<E>
> {
  /** Reads it again. */
  again: () => void | Promise<void>;
  /** Whether it is being read again now. */
  isTrying?: boolean;
}

/** In place of what could not be read: why, and a key that tries again. */
export function NotLoaded<E>({
  again,
  isTrying = false,
  ...why
}: NotLoadedProps<E>) {
  const words = useStudioWords();
  return (
    <div className="flex flex-col items-start gap-3">
      <FailureText {...why} />
      <Button
        clickAction={again}
        isLoading={isTrying}
        label={words.tryAgain}
        size="sm"
        variant="secondary"
      />
    </div>
  );
}
