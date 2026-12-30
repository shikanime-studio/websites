import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useId } from "react";
import { useWords } from "../../i18n/messages";
import { ScopeIcons } from "../../lib/icons";
import { hasNoGpuAtom } from "../../lib/photos/gallery-atoms";
import { chosenScopesAtom } from "../../lib/scopes/scope-atoms";
import { ScopeIds } from "../../lib/scopes/scopes";
import { Lacking } from "../compatibility/Lacking";
import { Readout } from "./Readout";
import { ScopeView } from "./ScopeView";

/** On a phone, all scopes in one: as many as are switched on. */
export function ScopesPanel() {
  const t = useWords();
  const [shown, toggle] = useAtom(chosenScopesAtom);
  const hasNoGpu = useAtomValue(hasNoGpuAtom);
  const noGpu = useId();

  return (
    <div className="flex h-72 min-h-0 flex-col">
      <div
        role="group"
        aria-label={t("panel.scopes")}
        aria-describedby={hasNoGpu ? noGpu : undefined}
        className="border-border flex shrink-0 gap-1 border-b px-3 py-1"
      >
        {ScopeIds.map((id) => {
          const Icon = ScopeIcons[id];
          return (
            <ToggleButton
              key={id}
              size="sm"
              icon={<Icon className="h-4 w-4" />}
              isIconOnly
              label={t(`scope.${id}`)}
              tooltip={t(`scope.${id}.hint`)}
              isDisabled={hasNoGpu}
              isPressed={shown.includes(id)}
              onPressedChange={() => toggle(id)}
            />
          );
        })}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-px">
        {hasNoGpu && (
          <div className="p-2">
            <Lacking feature="edits" id={noGpu} what={t("scope.noGpu")} />
          </div>
        )}
        {(hasNoGpu ? [] : shown).map((id) => (
          <ScopeView key={id} id={id} />
        ))}
      </div>
      <Readout values={["R", "G", "B", "H", "S", "L"]} />
    </div>
  );
}
