import type { ProfileForm } from "../../hooks/useMyProfile";
import { Switch } from "@astryxdesign/core/Switch";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useWords } from "../../i18n/messages";
import { HandleField } from "./HandleField";

const INSTAGRAM = "Instagram";
const SAMPLE = { handle: "shikanime", location: "Paris" };

/** What the page says of someone, and whether they can be asked. */
export function ProfileFields({
  form: { profile, change },
}: {
  form: ProfileForm;
}) {
  const t = useWords();
  return (
    <div className="flex flex-col gap-5">
      <HandleField
        onChange={(slug) => {
          change({ slug });
        }}
        placeholder={SAMPLE.handle}
        value={profile.slug}
      />
      <TextInput
        isOptional
        label={t("profile.headline")}
        onChange={(headline) => {
          change({ headline });
        }}
        placeholder={t("profile.headlinePlaceholder")}
        value={profile.headline}
      />
      <TextArea
        isOptional
        label={t("profile.bio")}
        onChange={(bio) => {
          change({ bio });
        }}
        rows={3}
        value={profile.bio}
      />
      <TextInput
        isOptional
        label={t("profile.location")}
        onChange={(location) => {
          change({ location });
        }}
        placeholder={SAMPLE.location}
        value={profile.location}
      />
      <TextInput
        description={t("profile.instagramHint")}
        isOptional
        label={INSTAGRAM}
        onChange={(instagram) => {
          change({ instagram });
        }}
        placeholder={SAMPLE.handle}
        value={profile.instagram}
      />
      <Switch
        label={t("profile.accept")}
        onChange={(acceptRequests) => {
          change({ acceptRequests });
        }}
        value={profile.acceptRequests}
      />
    </div>
  );
}
