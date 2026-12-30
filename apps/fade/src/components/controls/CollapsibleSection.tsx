import type { BooleanSettingId } from "../../lib/settings";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { use } from "react";
import { AloneContext } from "../../lib/alone-context";
import { settingActionAtom, settingsAtom } from "../../lib/settings";
import { ToolContext } from "../../lib/workspace/tool-context";
import { Explain } from "./Explain";

interface SectionProps {
  title: string;
  icon?: React.ElementType;
  children: React.ReactNode;
}

/** A sidebar section whose owner says whether it is open. */
export function Section({
  title,
  icon: Icon,
  children,
  isOpen,
  onOpenChange,
}: SectionProps & {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}) {
  const tool = use(ToolContext);
  return (
    <div className="border-border border-b py-2 group-first/tool:pt-0 group-last/tool:border-b-0">
      <div className="relative">
        <Collapsible
          isOpen={isOpen}
          onOpenChange={onOpenChange}
          trigger={
            <div className="text-secondary flex items-center gap-2">
              {Icon && <Icon className="h-4.5 w-4.5 shrink-0" />}
              <span className="studio-label">{title}</span>
            </div>
          }
        >
          <div className="pt-2 pb-1">{children}</div>
        </Collapsible>
        {tool !== undefined && (
          <div className="absolute -top-1 right-6">
            <Explain id={tool} name={title} />
          </div>
        )}
      </div>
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
  if (use(AloneContext)) return props.children;

  return (
    <Section
      {...props}
      isOpen={!settings[id]}
      onOpenChange={(isOpen) => setSetting({ _tag: "set", id, value: !isOpen })}
    />
  );
}
