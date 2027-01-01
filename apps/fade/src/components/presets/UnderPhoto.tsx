import { Button } from "@astryxdesign/core/Button";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useState } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useWords } from "../../i18n/messages";
import { idOf, liveOnAtom, liveSwitch } from "../../lib/live/live-modules";
import { underModuleAtom } from "../../lib/live/under-module";
import { settingActionAtom } from "../../lib/settings";
import { LivePanel } from "../live/LivePanel";
import { Filmstrip } from "../photos/Filmstrip";
import { PresetBrowser } from "./PresetBrowser";
import { PresetStrength } from "./PresetStrength";
import { PresetStrip } from "./PresetStrip";
import { SavePreset } from "./SavePreset";

const Rows = ["photos", "presets"] as const;

type Shown = "photos" | "presets" | "all presets" | "module";

const roomFor: Readonly<Record<Shown, string>> = {
  photos: "flex h-20",
  presets: "flex h-28",
  module: "min-h-0 overflow-y-auto overscroll-contain",
  "all presets": "min-h-0 overflow-y-auto overscroll-contain p-3",
};

/** What is under the photo, with the module that is open there, if any. */
function useShown(size: "row" | "all") {
  const { selectedFile } = useGallery();
  const [{ underPhoto = "photos" }] = useAtom(settingActionAtom);
  const module = useAtomValue(underModuleAtom);
  const presets: Shown = size === "all" ? "all presets" : "presets";
  const row = underPhoto === "presets" && selectedFile ? presets : "photos";
  const shown: Shown = module === null ? row : "module";
  return { selectedFile, module, shown };
}

/** What a phone has under the photo while no tool is open. */
export function UnderPhoto() {
  const t = useWords();
  const [size, setSize] = useState<"row" | "all">("row");
  const { selectedFile, module, shown } = useShown(size);
  const [isSaving, setIsSaving] = useState(false);
  const save = () => setIsSaving(true);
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
        {module !== null && <LivePanel key={module} id={module} />}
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
  const [module, open] = useAtom(underModuleAtom);
  const modules = useAtomValue(liveOnAtom);
  return (
    <TabList
      aria-label={t("presets.under")}
      role="tablist"
      value={module ?? underPhoto}
      onChange={(next) => {
        const value = Rows.find((row) => row === next);
        onShown();
        open(value ? null : next);
        if (value) set({ _tag: "set", id: "underPhoto", value });
      }}
    >
      <Tab label={t("panel.photos")} panelId="fade-under" value="photos" />
      <Tab label={t("presets")} panelId="fade-under" value="presets" />
      {modules.map((live) => (
        <Tab
          key={idOf(live)}
          label={live.declaration.label}
          panelId="fade-under"
          value={liveSwitch(idOf(live))}
        />
      ))}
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
