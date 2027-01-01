import type { Category } from "@shikanime-studio/reiya-sdk/contract";
import type { OwnItemType } from "@shikanime-studio/reiya-sdk/own-merch";
import { Button } from "@astryxdesign/core/Button";
import { Switch } from "@astryxdesign/core/Switch";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { longest } from "@shikanime-studio/reiya-sdk/own-merch";
import { useItemDraft } from "../../hooks/useItemDraft";
import { useWords } from "../../i18n/messages";
import { KindField } from "./KindField";
import { PicturesField } from "./PicturesField";
import { PriceFields } from "./PriceFields";

interface ItemFormProps {
  categories: readonly (typeof Category)["Type"][];
  /** The piece that is changed. A new one has none yet. */
  item: OwnItemType | undefined;
  onDone: () => void;
}

/** What an artist says of a piece, and where it is sold. */
export function ItemForm({ categories, item, onDone }: ItemFormProps) {
  const t = useWords();
  const { draft, isSaving, isWrong, save, write } = useItemDraft(item, onDone);
  const onlineOnly = useOnlineOnly();
  return (
    <div className="flex flex-col gap-4">
      <PicturesOf draft={draft} write={write} />
      <TextInput
        label={t("own.name")}
        onChange={(name) => write(() => ({ name }))}
        {...(isWrong.name && {
          status: { type: "error", message: t("own.nameWrong") },
        })}
        value={draft.name}
      />
      <KindField
        categories={categories}
        onChange={(category) => write(() => ({ category }))}
        value={draft.category}
      />
      <PriceFields draft={draft} onChange={(price) => write(() => price)} />
      <ShopField
        isWrong={isWrong.shop}
        onChange={(shopUrl) => write(() => ({ shopUrl }))}
        value={draft.shopUrl}
      />
      <TextArea
        isOptional
        label={t("own.about")}
        maxLength={longest.about}
        onChange={(about) => write(() => ({ about }))}
        rows={3}
        value={draft.about}
        width="100%"
      />
      <StockField
        onChange={(availability) => write(() => ({ availability }))}
        value={draft.availability}
      />
      <Button
        isLoading={isSaving}
        label={t(item ? "own.save" : "own.publish")}
        onClick={save}
        variant="primary"
        width="100%"
        {...onlineOnly}
      />
    </div>
  );
}

type ItemDrafting = ReturnType<typeof useItemDraft>;

/** One at a time is added, while others may still be on their way. */
function PicturesOf({ draft, write }: Pick<ItemDrafting, "draft" | "write">) {
  return (
    <PicturesField
      onAdd={(picture) =>
        write(({ pictures }) => ({ pictures: [...pictures, picture] }))
      }
      onRemove={(id) =>
        write(({ pictures }) => ({
          pictures: pictures.filter((picture) => picture.id !== id),
        }))
      }
      pictures={draft.pictures}
    />
  );
}

/** The page where it is sold, which is not one of ours. */
function ShopField({
  isWrong,
  onChange,
  value,
}: {
  isWrong: boolean;
  onChange: (url: string) => void;
  value: string;
}) {
  const t = useWords();
  return (
    <TextInput
      isOptional
      label={t("own.shop")}
      onChange={onChange}
      placeholder={t("own.shopSample")}
      {...(isWrong && {
        status: { type: "error", message: t("own.shopWrong") },
      })}
      value={value}
    />
  );
}

function StockField({
  onChange,
  value,
}: {
  onChange: (availability: OwnItemType["availability"]) => void;
  value: OwnItemType["availability"];
}) {
  const t = useWords();
  return (
    <Switch
      label={t("card.available")}
      onChange={(isOn) => onChange(isOn ? "available" : "unavailable")}
      value={value === "available"}
    />
  );
}
