import type { StudioListPlace } from "@shikanime-studio/design/list";
import type { OwnItemType } from "@shikanime-studio/reiya-sdk/own-merch";
import {
  StudioIconButton,
  StudioPicture,
  StudioStatus,
} from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { Pencil, Trash2 } from "lucide-react";
import { useWords } from "../../i18n/messages";

/** One of their pieces, with what can be done with it. */
export function OwnItemRow({
  item,
  onEdit,
  onRemove,
  place,
}: {
  item: OwnItemType;
  onEdit: () => void;
  onRemove: () => void;
  place: StudioListPlace;
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const { name } = item;
  return (
    <li {...place} className="bg-body flex items-center gap-3 p-3">
      <Cover item={item} />
      <div className="flex min-w-0 flex-1 flex-col">
        <ItemName item={item} />
        <ItemState item={item} />
      </div>
      <StudioIconButton
        icon={<Pencil className="size-4" />}
        label={t("own.edit", { name })}
        onClick={onEdit}
        variant="ghost"
        {...onlineOnly}
      />
      <StudioIconButton
        icon={<Trash2 className="size-4" />}
        label={t("own.remove", { name })}
        onClick={onRemove}
        variant="ghost"
        {...onlineOnly}
      />
    </li>
  );
}

function Cover({ item: { pictures } }: { item: OwnItemType }) {
  const [first] = pictures;
  return (
    <div className="bg-surface h-14 w-14 shrink-0">
      {first && (
        <StudioPicture
          alt=""
          className="h-full w-full object-cover"
          height={first.height}
          src={first.src}
          width={first.width}
        />
      )}
    </div>
  );
}

/** Nobody can open one that was taken down. */
function ItemName({ item: { id, name, state } }: { item: OwnItemType }) {
  return state === "shown" ? (
    <RouterLink
      className="truncate font-semibold hover:underline pointer-coarse:py-2"
      href={`/items/${id}`}
    >
      {name}
    </RouterLink>
  ) : (
    <span className="truncate font-semibold">{name}</span>
  );
}

function ItemState({ item: { availability, state } }: { item: OwnItemType }) {
  const t = useWords();
  if (state === "takenDown")
    return <StudioStatus light="off">{t("own.takenDown")}</StudioStatus>;
  return availability === "available" ? (
    <StudioStatus light="on">{t("card.available")}</StudioStatus>
  ) : (
    <StudioStatus light="off">{t("card.soldOut")}</StudioStatus>
  );
}
