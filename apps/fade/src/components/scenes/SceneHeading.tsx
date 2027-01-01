import type { Scene, Section } from "../../lib/scenes/scenes";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioEditableText } from "@shikanime-studio/design";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { Combine, Pencil } from "lucide-react";
import { useState } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useWords } from "../../i18n/messages";
import { menuOf } from "../../lib/menu";
import { tickedFilesAtom } from "../../lib/photos/chosen-atoms";
import { tickedOf, tickSceneAtom } from "../../lib/scenes/choose-scene-atom";
import { changeScenesAtom } from "../../lib/scenes/scene-atoms";

/** Over the photos of a scene: what it is called, and ticking all of them. */
export function SceneHeading({ section }: { section: Section }) {
  const t = useWords();
  const { scene, count } = section;
  const [isRenaming, setIsRenaming] = useState(false);
  const change = useAtomSet(changeScenesAtom);
  const name = scene.name ?? t("scene", { number: scene.number });
  return (
    <div
      role="group"
      aria-label={name}
      className="bg-surface border-border flex h-full items-center gap-2 border-b px-2"
    >
      <SceneTick {...{ section, name }} />
      <div className="text-primary min-w-0 flex-1 truncate text-sm">
        <StudioEditableText
          isEditing={isRenaming}
          label={t("scene.name")}
          value={name}
          onEditingChange={setIsRenaming}
          onKeep={(kept) => change({ _tag: "rename", scene, name: kept })}
        />
      </div>
      <Text type="supporting" className="shrink-0">
        {t("photos.count", { count })}
        <SceneTime scene={scene} />
      </Text>
      <MoreMenu
        label={t("scene.more", { name })}
        size="sm"
        alignment="end"
        items={menuOf([
          {
            ...{ label: t("scene.rename"), icon: Pencil },
            run: () => setIsRenaming(true),
          },
          {
            ...{ label: t("scene.join"), icon: Combine },
            isDisabled: scene.number === 1,
            run: () => change({ _tag: "join", scene }),
          },
        ])}
      />
    </div>
  );
}

function SceneTick({ section, name }: { section: Section; name: string }) {
  const t = useWords();
  const { files } = useGallery();
  const ticked = useAtomValue(tickedFilesAtom);
  const tick = useAtomSet(tickSceneAtom);
  const { first, count } = section;
  const how = tickedOf(files.slice(first, first + count), ticked);
  return (
    <CheckboxInput
      isLabelHidden
      label={t("scene.choose", { name })}
      value={how === "some" ? "indeterminate" : how === "all"}
      onChange={() => tick(section)}
    />
  );
}

/** From when to when it went, on the clock of the camera. */
function SceneTime({ scene: { shots } }: { scene: Scene }) {
  const time = new Intl.DateTimeFormat(formattingTag[useLanguage()], {
    timeStyle: "short",
  });
  const [first, last] = [shots[0], shots.at(-1)];
  if (!first || !last) return null;
  return (
    <span className="max-sm:hidden">
      {" · "}
      {time.formatRange(first.at, last.at)}
    </span>
  );
}
