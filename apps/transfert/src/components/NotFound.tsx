import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import * as stylex from "@stylexjs/stylex";
import { Panel } from "./Panel";

const styles = stylex.create({
  action: { alignSelf: "flex-start" },
});

export function NotFound() {
  return (
    <Panel label="404" title="This page doesn't exist">
      <Text color="secondary">
        The page you're looking for may have moved or never existed.
      </Text>
      <Button
        href="/"
        label="Go home"
        variant="primary"
        xstyle={styles.action}
      />
    </Panel>
  );
}
