import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { useIsOnline } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useRouter } from "@tanstack/react-router";

/**
 * Stands in for a page that could not be read: most often one that this device
 * has no copy of, while there is no connection.
 */
export function PageFailed({ reset }: { reset: () => void }) {
  const words = useStudioWords();
  const isOnline = useIsOnline();
  const router = useRouter();
  return (
    <div className="studio-shell studio-shell--narrow flex flex-col py-20 sm:py-28">
      <Card padding={6}>
        <div className="flex flex-col items-center gap-4 text-center">
          <Heading level={1} type="display-3">
            {words.pageFailed}
          </Heading>
          <Text color="secondary">
            {isOnline ? words.pageFailedBody : words.pageFailedOffline}
          </Text>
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
