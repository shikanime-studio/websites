import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { Panel } from "./Panel";

export function NotFound() {
  return (
    <Panel label="404" title="This page doesn't exist">
      <Text color="secondary">
        The page you're looking for may have moved or never existed.
      </Text>
      <Button
        className="self-start"
        href="/"
        label="Go home"
        variant="primary"
      />
    </Panel>
  );
}
