import { ColorChoice } from "./ColorChoice";
import { FormatChoice } from "./FormatChoice";
import { LayersChoice } from "./LayersChoice";
import { LightChoice } from "./LightChoice";
import { QualityChoice } from "./QualityChoice";
import { SizeChoice } from "./SizeChoice";

/** What kind of file the photos become, and how large. */
export function FileChoices() {
  return (
    <>
      <FormatChoice />
      <QualityChoice />
      <ColorChoice />
      <LightChoice />
      <LayersChoice />
      <SizeChoice />
    </>
  );
}
