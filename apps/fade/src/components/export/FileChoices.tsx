import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { useExportedSize } from "../../hooks/export/useExportedSize";
import { useWords } from "../../i18n/messages";
import { exportedItemsAtom } from "../../lib/export/export-atoms";
import { ColorChoice } from "./ColorChoice";
import { FormatChoice } from "./FormatChoice";
import { LayersChoice } from "./LayersChoice";
import { LightChoice } from "./LightChoice";
import { QualityChoice } from "./QualityChoice";
import { SizeChoice } from "./SizeChoice";

/** What kind of file the photos become, and how large. */
export function FileChoices() {
  const t = useWords();
  const size = useExportedSize();
  const isAlone = useAtomValue(exportedItemsAtom).length === 1;
  return (
    <>
      <FormatChoice />
      <QualityChoice />
      <ColorChoice />
      <LightChoice />
      <LayersChoice />
      <SizeChoice />
      {size && isAlone && (
        <Text type="label">
          {t("export.size", { width: size.width, height: size.height })}
        </Text>
      )}
    </>
  );
}
