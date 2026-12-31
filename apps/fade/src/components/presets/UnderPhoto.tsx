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

type Shown = "photos" | "presets" | "all presets";

const roomFor: Readonly<Record<Shown, string>> = {
  photos: "flex h-20",
  presets: "flex h-28",
  "all presets": "min-h-0 overflow-y-auto overscroll-contain p-3",
};

/** What a phone has under the photo while no tool is open. */
export function UnderPhoto() {
  const t = useWords();
  const { selectedFile } = useGallery();
  const [{ underPhoto = "photos" }] = useAtom(settingActionAtom);
  const [size, setSize] = useState<"row" | "all">("row");
  const [isSaving, setIsSaving] = useState(false);
  const save = () => setIsSaving(true);
  const presets = size === "all" ? "all presets" : "presets";
  const shown = underPhoto === "presets" && selectedFile ? presets : "photos";
  return (
    <section
      aria-label={t("presets.under")}
      className="bg-surface border-border flex max-h-[48dvh] shrink-0 flex-col border-t"
    >
      <div className="border-border flex h-11 shrink-0 items-center gap-3 border-b px-2">
        <RowTabs onShown={() => setSize("row")} />
        {shown === "all presets" && <LessKey onLess={() => setSize("row")} />}
        {shown === "presets" && <PresetStrength />}
      </div>
      <div id="fade-under" className={roomFor[shown]}>
        {shown === "photos" && <Filmstrip />}
        {shown === "presets" && selectedFile && (
          <PresetStrip
            fileItem={selectedFile}
            onAll={() => setSize("all")}
            onSave={save}
          />
        )}
        {shown === "all presets" && selectedFile && (
          <PresetBrowser fileItem={selectedFile} onSave={save} />
        )}
      </div>
      <SavePreset isOpen={isSaving} onClose={() => setIsSaving(false)} />
    </section>
  );
}

function RowTabs({ onShown }: { onShown: () => void }) {
  const t = useWords();
  const [{ underPhoto = "photos" }, set] = useAtom(settingActionAtom);
  return (
    <TabList
      aria-label={t("presets.under")}
      role="tablist"
      value={underPhoto}
      onChange={(next) => {
        const value = Rows.find((row) => row === next);
        onShown();
        if (value) set({ _tag: "set", id: "underPhoto", value });
      }}
    >
      <Tab label={t("panel.photos")} panelId="fade-under" value="photos" />
      <Tab label={t("presets")} panelId="fade-under" value="presets" />
    </TabList>
  );
}

function LessKey({ onLess }: { onLess: () => void }) {
  const t = useWords();
  return (
    <div className="ml-auto">
      <Button
        label={t("presets.less")}
        size="sm"
        variant="ghost"
        onClick={onLess}
      />
    </div>
  );
}
