import type { BooleanSettingId } from "../lib/settings";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { settingActionAtom, settingsAtom } from "../lib/settings";

interface SectionProps {
  title: string;
  icon?: React.ElementType;
  children: React.ReactNode;
  className?: string;
}

/** A sidebar section whose owner says whether it is open. */
export function Section({
  title,
  icon: Icon,
  children,
  className = "",
  isOpen,
  onOpenChange,
}: SectionProps & {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}) {
  return (
    <div className={className}>
      <Collapsible
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        trigger={
          <div className="border-border text-secondary mb-5 flex w-full items-center gap-2 border-b pb-3">
            {Icon && <Icon className="h-4.5 w-4.5" />}
            <Text type="label" className="m-0 uppercase">
              {title}
            </Text>
          </div>
        }
      >
        {children}
      </Collapsible>
    </div>
  );
}

/** A section that remembers whether it is open under a setting of its own. */
export function CollapsibleSection({
  id,
  ...props
}: SectionProps & { id: BooleanSettingId }) {
  const settings = useAtomValue(settingsAtom);
  const setSetting = useAtomSet(settingActionAtom);

  return (
    <Section
      {...props}
      isOpen={!settings[id]}
      onOpenChange={(isOpen) =>
        setSetting({ _tag: "set", id, value: !isOpen })
      }
    />
  );
}
