import type { ReactNode } from "react";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { Text } from "@astryxdesign/core/Text";
import { useState } from "react";
import { useWords } from "../../i18n/messages";

interface MoreSlidersProps {
  /** Whether one of them is searched for, which opens it. */
  wanted: "one" | "none";
  children: ReactNode;
}

/** The sliders of a tool that few photos need, folded away until asked for. */
export function MoreSliders({ wanted, children }: MoreSlidersProps) {
  const t = useWords();
  const [isOpen, setIsOpen] = useState(false);
  if (wanted === "one" && !isOpen) setIsOpen(true);
  return (
    <Collapsible
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <span className="flex items-center pointer-coarse:min-h-10">
          <Text type="label" color="secondary">
            {t("step.more")}
          </Text>
        </span>
      }
    >
      <div className="flex flex-col gap-2 pt-2 max-md:portrait:gap-4">
        {children}
      </div>
    </Collapsible>
  );
}
