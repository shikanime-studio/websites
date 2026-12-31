import type {
  Audience,
  SharedWords,
} from "@shikanime-studio/fade-sdk/shared-module";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { LookTags } from "@shikanime-studio/effects/tags";
import { longest } from "@shikanime-studio/fade-sdk/shared-module";
import { useId } from "react";
import { useWords } from "../../i18n/messages";

interface WordsFormProps {
  audience: Audience;
  words: SharedWords;
  onChange: (words: SharedWords) => void;
}

/** What a module is called, by whom, what it does, and how it is found. */
export function WordsForm({ audience, words, onChange }: WordsFormProps) {
  const t = useWords();
  const { name, author, about, tags } = words;
  const patch = (change: Partial<SharedWords>) =>
    onChange({ ...words, ...change });
  return (
    <>
      <TextInput
        label={t("market.name")}
        value={name}
        width="100%"
        onChange={(value) => patch({ name: value.slice(0, longest.name) })}
      />
      <TextInput
        label={t("market.author")}
        value={author}
        width="100%"
        onChange={(value) => patch({ author: value.slice(0, longest.author) })}
      />
      <TextArea
        label={t("market.about")}
        maxLength={longest.about}
        placeholder={t("market.aboutHint")}
        rows={2}
        value={about}
        width="100%"
        onChange={(value) => patch({ about: value })}
      />
      <TagChoice
        audience={audience}
        tags={tags}
        onChange={(chosen) => patch({ tags: chosen })}
      />
    </>
  );
}

type Tags = SharedWords["tags"];

function TagChoice({
  audience,
  tags,
  onChange,
}: {
  audience: Audience;
  tags: Tags;
  onChange: (tags: Tags) => void;
}) {
  const t = useWords();
  const hint = useId();
  const toggled = (tag: Tags[number]) =>
    tags.includes(tag) ? tags.filter((one) => one !== tag) : [...tags, tag];
  return (
    <div
      role="group"
      aria-label={t("plugins.tags")}
      aria-describedby={hint}
      className="flex flex-col gap-1"
    >
      <span id={hint} className="studio-setting__hint">
        {t(audience === "link" ? "market.tagsHintLink" : "market.tagsHint")}
      </span>
      <div className="flex flex-wrap gap-1">
        {LookTags.map((tag) => (
          <ToggleButton
            key={tag}
            isPressed={tags.includes(tag)}
            label={t(`tag.${tag}`)}
            size="sm"
            onPressedChange={() => onChange(toggled(tag))}
          />
        ))}
      </div>
    </div>
  );
}
