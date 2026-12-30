import { Button } from "@astryxdesign/core/Button";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { useAtom } from "@effect/atom-react";
import { useState } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useWords } from "../../i18n/messages";
import { settingActionAtom } from "../../lib/settings";
import { Filmstrip } from "../photos/Filmstrip";
import { PresetBrowser } from "./PresetBrowser";
import { PresetStrength } from "./PresetStrength";
import { PresetStrip } from "./PresetStrip";
import { SavePreset } from "./SavePreset";

const Rows = ["photos", "presets"] as const;

/** What a phone has under the photo while no tool is open. */
export function UnderPhoto() {
  const t = useWords();
  const { selectedFile } = useGallery();
  const [{ underPhoto = "photos" }, set] = useAtom(settingActionAtom);
  const [size, setSize] = useState<"row" | "all">("row");
  const [isSaving, setIsSaving] = useState(false);
  const save = () => setIsSaving(true);
  const show = (next: string) => {
    const value = Rows.find((row) => row === next);
    setSize("row");
    if (value) set({ _tag: "set", id: "underPhoto", value });
  };
  const isPresets = underPhoto === "presets" && selectedFile;
  const isAll = isPresets && size === "all";
  return (
    <section
      aria-label={t("presets.under")}
      className="bg-surface border-border flex max-h-[48dvh] shrink-0 flex-col border-t"
    >
      <div className="border-border flex h-11 shrink-0 items-center gap-3 border-b px-2">
        <TabList
          aria-label={t("presets.under")}
          role="tablist"
          value={underPhoto}
          onChange={show}
        >
          <Tab label={t("panel.photos")} panelId="fade-under" value="photos" />
          <Tab label={t("presets")} panelId="fade-under" value="presets" />
        </TabList>
        {isAll ? (
          <div className="ml-auto">
            <Button
              label={t("presets.less")}
              size="sm"
              variant="ghost"
              onClick={() => setSize("row")}
            />
          </div>
        ) : (
          isPresets && <PresetStrength />
        )}
      </div>
      <div
        id="fade-under"
        className={
          isAll
            ? "min-h-0 overflow-y-auto overscroll-contain p-3"
            : `flex ${isPresets ? "h-28" : "h-20"}`
        }
      >
        {isPresets ? (
          isAll ? (
            <PresetBrowser fileItem={selectedFile} onSave={save} />
          ) : (
            <PresetStrip
              fileItem={selectedFile}
              onAll={() => setSize("all")}
              onSave={save}
            />
          )
        ) : (
          <Filmstrip />
        )}
      </div>
      <SavePreset isOpen={isSaving} onClose={() => setIsSaving(false)} />
    </section>
  );
}
