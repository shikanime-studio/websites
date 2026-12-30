import type { Preset } from "../../lib/edits/presets";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { presetsAtom } from "../../lib/edits/presets";
import { toolIcon } from "../../lib/icons";
import { listedLooks, lookUpdateFor } from "../../lib/plugins/marketplace";

const LookIcon = toolIcon("presets");

/** A look that someone added. It is among the presets, and has no switch. */
export function AddedLook({ look }: { look: Preset }) {
  const t = useWords();
  const change = useAtomSet(presetsAtom);
  const [isAsking, setIsAsking] = useState(false);
  const { id, name, origin } = look;
  const author = listedLooks.find((one) => one.id === origin)?.author;
  const update = lookUpdateFor(look, listedLooks);
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-center gap-2">
        <LookIcon aria-hidden className="h-4 w-4 shrink-0" />
        <div className="min-w-0 flex-1">
          <span className="font-medium">{name}</span>
          <p className="studio-setting__hint">
            {t("plugins.isLook")}
            {" · "}
            {author === undefined
              ? t("plugins.marketplace")
              : t("plugins.by", { author })}
          </p>
        </div>
        <StudioIconButton
          icon={<Trash2 className="h-4 w-4" />}
          label={t("plugins.deleteLook", { name })}
          size="sm"
          variant="ghost"
          onClick={() => setIsAsking(true)}
        />
      </div>
      {update && (
        <div>
          <Button
            label={t("plugins.update", { name })}
            size="sm"
            variant="secondary"
            onClick={() => change({ _tag: "install", look: update })}
          />
        </div>
      )}
      <AlertDialog
        actionLabel={t("plugins.deleteLook", { name })}
        description={t("plugins.deleteLookWhy")}
        isOpen={isAsking}
        onAction={() => change({ _tag: "delete", id })}
        onOpenChange={setIsAsking}
        title={t("plugins.deleteLookTitle", { name })}
      />
    </li>
  );
}
