import type { ShownPreset } from "../../lib/presets/preset-list";
import { useAtom, useAtomSet } from "@effect/atom-react";
import { useNavigate } from "@tanstack/react-router";
import { Heart, PencilLine, Share2, Trash2, WandSparkles } from "lucide-react";
import { useWords } from "../../i18n/messages";
import {
  favorPresetAtom,
  givePresetAtom,
} from "../../lib/presets/preset-atoms";
import { presetsAtom } from "../../lib/presets/presets";
import { usePresetName } from "./usePresetName";

/** What can be done with a preset, by its name. */
export function usePresetActions(preset: ShownPreset, onRename: () => void) {
  const t = useWords();
  const name = usePresetName()(preset);
  const [given, give] = useAtom(givePresetAtom);
  const favor = useAtomSet(favorPresetAtom);
  const change = useAtomSet(presetsAtom);
  const navigate = useNavigate();
  const { id, isFavorite, source } = preset;
  const isDisabled = source !== "own";
  return {
    use: {
      ...{ label: t("presets.use"), icon: WandSparkles },
      isDisabled: given?.id === id,
      run: () => give({ ...preset, name }),
    },
    favorite: {
      label: t(isFavorite ? "presets.unfavor" : "presets.favor", { name }),
      ...{ icon: Heart, run: () => favor(id) },
    },
    rename: {
      ...{ label: t("presets.rename"), icon: PencilLine },
      ...{ isDisabled, run: onRename },
    },
    share: {
      ...{ label: t("market.share"), icon: Share2 },
      isDisabled: isDisabled || preset.people !== undefined,
      run: () => void navigate({ to: "/modules/send", search: { module: id } }),
    },
    remove: {
      ...{ label: t("presets.delete", { name }), icon: Trash2, isDisabled },
      run: () => change({ _tag: "delete", id }),
    },
  };
}
