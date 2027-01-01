import type { BooleanSettingId } from "../../lib/settings";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { use, useEffect, useRef } from "react";
import { AloneContext } from "../../lib/alone-context";
import { settingActionAtom, settingsAtom } from "../../lib/settings";
import { ToolContext } from "../../lib/workspace/tool-context";
import { Explain } from "./Explain";

interface SectionProps {
  title: string;
  icon?: React.ElementType;
  children: React.ReactNode;
  /** What its name says of the photo. */
  mark?: React.ReactNode;
}

/** Brings what was just unfolded in sight, as far as there is room for it. */
function useSeenOnceOpen(isOpen: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const wasOpenRef = useRef(isOpen);
  useEffect(() => {
    if (isOpen && !wasOpenRef.current)
      ref.current?.scrollIntoView({ block: "nearest" });
    wasOpenRef.current = isOpen;
  }, [isOpen]);
  return ref;
}

/** A sidebar section whose owner says whether it is open. */
export function Section({
  title,
  icon: Icon,
  children,
  mark,
  isOpen,
  onOpenChange,
}: SectionProps & {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}) {
  const tool = use(ToolContext);
  const ref = useSeenOnceOpen(isOpen);
  return (
    <div
      ref={ref}
      className="border-border border-b py-2 group-last/tool:border-b-0 pointer-coarse:py-0"
    >
      <div className="relative">
        <Collapsible
          isOpen={isOpen}
          onOpenChange={onOpenChange}
          trigger={
            <div className="text-secondary flex items-center gap-2 pointer-coarse:min-h-10">
              {Icon && <Icon className="h-4.5 w-4.5 shrink-0" />}
              <span className="studio-label">{title}</span>
              {mark}
            </div>
          }
        >
          <div className="pt-2 pb-1">{children}</div>
        </Collapsible>
        {isOpen && tool !== undefined && (
          <div className="absolute -top-1 right-6 pointer-coarse:top-0">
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
