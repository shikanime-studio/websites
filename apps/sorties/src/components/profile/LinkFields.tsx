import type { ProfileDraft } from "../../lib/draft";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useWords } from "../../i18n/messages";

type ProfileLink = ProfileDraft["links"][number];

const SAMPLE_URL = "https://…";

/** One link: what it says, and where it goes. */
export function LinkFields({
  value,
  onChange,
  onRemove,
}: {
  value: ProfileLink;
  onChange: (link: ProfileLink) => void;
  onRemove: () => void;
}) {
  const t = useWords();
  return (
    <div className="flex gap-2">
      <TextInput
        isRequired
        label={t("profile.linkLabel")}
        onChange={(label) => {
          onChange({ ...value, label });
        }}
        placeholder={t("profile.linkPlaceholder")}
        value={value.label}
      />
      <TextInput
        isRequired
        label={t("profile.linkUrl")}
        onChange={(url) => {
          onChange({ ...value, url });
        }}
        placeholder={SAMPLE_URL}
        value={value.url}
      />
      <Button
        aria-label={t("profile.removeLink")}
        icon={<span aria-hidden>×</span>}
        label={t("profile.remove")}
        onClick={onRemove}
        size="sm"
        variant="ghost"
      />
    </div>
  );
}
