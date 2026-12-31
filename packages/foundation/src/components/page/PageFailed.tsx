import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { useIsOnline } from "@shikanime-studio/design";
import { useLanguage, useStudioWords } from "@shikanime-studio/design/i18n";
import {
  capacityIn,
  OutOfCapacity,
} from "@shikanime-studio/std/out-of-capacity";
import { useHydrated, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { capacityWords } from "../../capacity-words";

/** Why there is no page. Only the browser knows what time it is for them. */
function useReason(error: unknown): string {
  const words = useStudioWords();
  const language = useLanguage();
  const isOnline = useIsOnline();
  const isHydrated = useHydrated();
  const [now] = useState(() => Date.now());
  if (!isOnline) return words.pageFailedOffline;
  const met = capacityIn(error, now);
  if (met === null) return words.pageFailedBody;
  return capacityWords(
    isHydrated ? met : new OutOfCapacity({ until: null }),
    language,
  );
}

/**
 * Stands in for a page that could not be read: most often one that this device
 * has no copy of, while there is no connection.
 */
export function PageFailed({
  error,
  reset,
}: {
  error?: unknown;
  reset: () => void;
}) {
  const words = useStudioWords();
  const reason = useReason(error);
  const router = useRouter();
  return (
    <div className="studio-shell studio-shell--narrow flex flex-col py-20 sm:py-28">
      <Card padding={6}>
        <div className="flex flex-col items-center gap-4 text-center">
          <Heading level={1} type="display-3">
            {words.pageFailed}
          </Heading>
          <Text color="secondary">{reason}</Text>
          <Button
            clickAction={async () => {
              reset();
              await router.invalidate();
            }}
            label={words.tryAgain}
            variant="primary"
          />
        </div>
      </Card>
    </div>
  );
}
