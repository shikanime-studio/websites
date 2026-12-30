import type { UnsupportedProps } from "./UnsupportedHelp";
import { Popover } from "@astryxdesign/core/Popover";
import { VStack } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { useRef } from "react";
import { useStudioWords } from "../../i18n/words";
import { StudioIconButton } from "../icons/StudioIconButton";
import { WarningIcon } from "../icons/WarningIcon";
import { UnsupportedHelp } from "./UnsupportedHelp";

/**
 * The sign beside a greyed key that this browser or device can't do. It opens
 * what doesn't work, why, and what helps, with a tap, a click or the keyboard.
 */
export function StudioUnsupported({ id, what, help, link }: UnsupportedProps) {
  const words = useStudioWords();
  const wordsRef = useRef<HTMLDivElement>(null);
  return (
    <span className="studio-unsupported">
      <Popover
        alignment="start"
        // The words take the focus, so that they are read out.
        hasAutoFocus={false}
        hasCloseButton={false}
        label={what}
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
            <Text as="p" weight="semibold">
              {what}
            </Text>
            <UnsupportedHelp help={help} link={link} />
          </VStack>
        }
      >
        <StudioIconButton
          icon={<WarningIcon />}
          isIconOnly={false}
          label={words.unsupported}
          size="sm"
          tooltip={what}
          variant="ghost"
        />
      </Popover>
      {/* Hidden, but still read out for the key that it describes. */}
      <span hidden id={id}>
        {what} {help}
      </span>
    </span>
  );
}
