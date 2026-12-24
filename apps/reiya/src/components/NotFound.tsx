import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";

/** The site's own 404: a framed box on the ground. */
export function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center p-6">
      <Card className="w-full max-w-xl" padding={8}>
        <div className="flex flex-col items-center gap-4 text-center">
          <p className="font-display text-6xl font-black">404</p>
          <Heading level={1} type="display-3">
            This page is currently in the oven.
          </Heading>
          <Text color="secondary">
            We couldn't find the page you're looking for. It might have been
            eaten by our mascot or it's still being baked!
          </Text>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button href="/" label="Take Me Home" variant="primary" />
            <Button href="/explore" label="Explore Merch" variant="secondary" />
          </div>
        </div>
      </Card>
      <p className="text-secondary mt-6 text-xs">Error code: 404 • Not Found</p>
    </div>
  );
}
