import type { RenderPlugin } from "@shikanime-studio/images";
import type { JoinedTool } from "../../lib/workspace/joined-tools";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { Text } from "@astryxdesign/core/Text";
import { use } from "react";
import { useUnfolded } from "../../hooks/edits/useUnfolded";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { AloneContext } from "../../lib/alone-context";
import { toolIcon } from "../../lib/icons";
import { Section } from "../controls/CollapsibleSection";
import { Explain } from "../controls/Explain";
import { ChangedMark } from "./ChangedMark";
import { ModuleSection } from "./ModuleSection";

interface JoinedSectionProps {
  tool: JoinedTool;
  parts: readonly RenderPlugin[];
}

/** Modules that change the same thing, as one tool. */
export function JoinedSection({ tool, parts }: JoinedSectionProps) {
  const t = useWords();
  const isAlone = use(AloneContext);
  const { id, label, folded = [], isOpenAtFirst = false } = tool;
  const { isOpen, setIsOpen } = useUnfolded(id, isOpenAtFirst);
  const controls = (
    <AloneContext value>
      <div className="flex flex-col gap-2 max-md:portrait:gap-4">
        {parts.map((part) =>
          folded.includes(part.id) ? (
            <FoldedPart key={part.id} part={part} />
          ) : (
            <ModuleSection key={part.id} plugin={part} />
          ),
        )}
      </div>
    </AloneContext>
  );
  if (isAlone) return controls;
  return (
    <Section
      title={t(label)}
      icon={toolIcon(id)}
      mark={<ChangedMark parts={parts} />}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
    >
      {controls}
    </Section>
  );
}

/** A part that few photos need, under its name. */
function FoldedPart({ part }: { part: RenderPlugin }) {
  const modules = useModuleWords();
  const { isOpen, setIsOpen } = useUnfolded(part.id, false);
  const name = modules.label(part);
  return (
    <div className="relative">
      <Collapsible
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        trigger={
          <span className="flex items-center gap-2 pointer-coarse:min-h-10">
            <Text type="label" color="secondary">
              {name}
            </Text>
            <ChangedMark parts={[part]} />
          </span>
        }
      >
        <div className="pt-2">
          <ModuleSection plugin={part} />
        </div>
      </Collapsible>
      {isOpen && (
        <div className="absolute -top-1 right-6 pointer-coarse:top-0">
          <Explain id={part.id} name={name} />
        </div>
      )}
    </div>
  );
}
