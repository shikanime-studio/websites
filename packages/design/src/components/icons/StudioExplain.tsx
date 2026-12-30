import { Popover } from "@astryxdesign/core/Popover";
import { VStack } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { useRef } from "react";
import { Icon } from "./Icon";
import { StudioIconButton } from "./StudioIconButton";

/**
 * A question mark beside something that its name does not explain. It opens a
 * few sentences about it with a tap, a click or the keyboard, so that it works
 * where nothing hovers. Its bubble only says what it is about.
 */
export function StudioExplain({
  label,
  text,
}: {
  /** What it explains, such as "About Curve". */
  label: string;
  /** A paragraph a line: what it does first, then how to go about it. */
  text: string;
}) {
  const wordsRef = useRef<HTMLDivElement>(null);
  return (
    <Popover
      alignment="end"
      // There is nothing to press in it: the words take the focus, so that they
      // are read out.
      hasAutoFocus={false}
      hasCloseButton={false}
      label={label}
      onOpenChange={(isOpen) => {
        if (isOpen) requestAnimationFrame(() => wordsRef.current?.focus());
      }}
      width="min(20rem, calc(100vw - 2rem))"
      content={
        <VStack
          ref={wordsRef}
          gap={2}
          style={{ outline: "none" }}
          tabIndex={-1}
        >
          {text.split("\n").map((paragraph) => (
            <Text as="p" key={paragraph}>
              {paragraph}
            </Text>
          ))}
        </VStack>
      }
    >
      <StudioIconButton
        icon={
          <Icon>
            <circle cx="8" cy="8" r="6.25" />
            <path d="M6 6.25a2 2 0 1 1 2.75 1.85c-.5.2-.75.5-.75 1.15M8 11.5v.01" />
          </Icon>
        }
        label={label}
        size="sm"
        variant="ghost"
      />
    </Popover>
  );
}
