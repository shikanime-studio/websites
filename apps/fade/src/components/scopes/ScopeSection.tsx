import type { ScopeId } from "../../lib/scopes/scopes";
import { useUnfolded } from "../../hooks/edits/useUnfolded";
import { useWords } from "../../i18n/messages";
import { ScopeIcons } from "../../lib/icons";
import { Section } from "../controls/CollapsibleSection";
import { ScopePanel } from "./ScopePanel";

/** One scope among the tools of a phone. It is only counted while it is open. */
export function ScopeSection({ id }: { id: ScopeId }) {
  const t = useWords();
  const { isOpen, setIsOpen } = useUnfolded(id, false);
  return (
    <Section
      title={t(`scope.${id}`)}
      icon={ScopeIcons[id]}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
    >
      <div className="h-64">{isOpen && <ScopePanel id={id} />}</div>
    </Section>
  );
}
