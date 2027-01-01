import type { OwnMerchType } from "@shikanime-studio/reiya-sdk/own-merch";
import { Button } from "@astryxdesign/core/Button";
import { MultiSelector } from "@astryxdesign/core/MultiSelector";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { longest } from "@shikanime-studio/reiya-sdk/own-merch";
import { useArtistDraft } from "../../hooks/useArtistDraft";
import { useWords } from "../../i18n/messages";

interface ArtistFormProps {
  merch: OwnMerchType;
  onDone: () => void;
}

/** Who an artist is, and the conventions where they have a booth. */
export function ArtistForm({ merch, onDone }: ArtistFormProps) {
  const t = useWords();
  const { draft, isSaving, isWrong, save, write } = useArtistDraft(
    merch.artist,
    onDone,
  );
  const onlineOnly = useOnlineOnly();
  return (
    <div className="flex flex-col gap-4">
      <TextInput
        label={t("own.artistName")}
        onChange={(name) => write({ name })}
        {...(isWrong.name && {
          status: { type: "error", message: t("own.nameWrong") },
        })}
        value={draft.name}
      />
      <TextArea
        isOptional
        label={t("own.about")}
        maxLength={longest.about}
        onChange={(about) => write({ about })}
        rows={3}
        value={draft.about}
        width="100%"
      />
      <LinksField
        isWrong={isWrong.links}
        onChange={(links) => write({ links })}
        value={draft.links}
      />
      <BoothsField
        conventions={merch.conventions}
        onChange={(conventions) => write({ conventions })}
        value={draft.conventions}
      />
      <Button
        isLoading={isSaving}
        label={t("own.save")}
        onClick={save}
        variant="primary"
        width="100%"
        {...onlineOnly}
      />
    </div>
  );
}

/** Their pages elsewhere, one on each line. */
function LinksField({
  isWrong,
  onChange,
  value,
}: {
  isWrong: boolean;
  onChange: (links: string) => void;
  value: string;
}) {
  const t = useWords();
  return (
    <TextArea
      description={t("own.linksHow", { most: longest.links })}
      isOptional
      label={t("own.links")}
      onChange={onChange}
      {...(isWrong && {
        status: { type: "error", message: t("own.linksWrong") },
      })}
      rows={3}
      value={value}
      width="100%"
    />
  );
}

/** Where they sell in person, of the conventions to come. */
function BoothsField({
  conventions,
  onChange,
  value,
}: Pick<OwnMerchType, "conventions"> & {
  onChange: (slugs: readonly string[]) => void;
  value: readonly string[];
}) {
  const t = useWords();
  return (
    <MultiSelector
      hasSearch
      isDisabled={conventions.length === 0}
      isOptional
      label={t("own.booths")}
      onChange={onChange}
      options={conventions.map(({ slug, name }) => ({
        value: slug,
        label: name,
      }))}
      value={[...value]}
      width="100%"
    />
  );
}
