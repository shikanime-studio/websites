import type { ModuleSettings } from "@shikanime-studio/images";
import type { FileItem } from "../../lib/photos/fs";
import { useAtomValue } from "@effect/atom-react";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { useMemo } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useWords } from "../../i18n/messages";
import { lookOnAtom } from "../../lib/presets/preset-picture-atoms";
import { PluginPicture } from "../plugins/PluginPicture";

/** Each is loaded for this, which takes memory. */
const Most = 2;

/** The nearest other photos, half of each with a look. */
export function OnOthers({ look }: { look: ModuleSettings }) {
  const t = useWords();
  const { files, selectedIndex } = useGallery();
  const others = files
    .map((file, index) => ({ file, far: Math.abs(index - selectedIndex) }))
    .filter(({ file, far }) => far > 0 && file.mimeType?.startsWith("image/"))
    .sort((a, b) => a.far - b.far)
    .slice(0, Most);
  if (others.length === 0) return null;
  return (
    <section className="flex flex-col gap-1">
      <h3 className="studio-label m-0">{t("presets.others")}</h3>
      <div className="grid grid-cols-2 gap-2">
        {others.map(({ file }) => (
          <OnOther key={file.name} fileItem={file} look={look} />
        ))}
      </div>
    </section>
  );
}

function OnOther({
  fileItem,
  look,
}: {
  fileItem: FileItem;
  look: ModuleSettings;
}) {
  const drawing = useMemo(() => lookOnAtom(fileItem, look), [fileItem, look]);
  const drawn = useAtomValue(drawing);
  const none = { before: null, after: null };
  return (
    <div
      aria-busy={isInitial(drawn)}
      className="bg-muted relative aspect-[4/3] overflow-hidden"
    >
      <PluginPicture
        {...getOrElse(drawn, () => none)}
        isWaiting={isInitial(drawn) || drawn.waiting}
        name={fileItem.name}
        split={0.5}
      />
    </div>
  );
}
