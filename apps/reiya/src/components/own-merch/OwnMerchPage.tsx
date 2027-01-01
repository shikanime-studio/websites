import type { Category } from "@shikanime-studio/reiya-sdk/contract";
import type { OwnMerchType } from "@shikanime-studio/reiya-sdk/own-merch";
import { StudioBlockLoading } from "@shikanime-studio/design";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { Loaded } from "@shikanime-studio/foundation/loading/loaded";
import { NotLoaded } from "@shikanime-studio/foundation/loading/not-loaded";
import { useWords } from "../../i18n/messages";
import { ownMerchAtom } from "../../rpc/client";
import { ReportsLink } from "../reports/ReportsLink";
import { ArtistForm } from "./ArtistForm";
import { FormWindow } from "./FormWindow";
import { ItemForm } from "./ItemForm";
import { OwnArtist } from "./OwnArtist";
import { OwnItems } from "./OwnItems";

/** In the address for a piece that is not there yet. No id is like it. */
const NewItem = "new";

interface OwnMerchPageProps {
  categories: readonly (typeof Category)["Type"][];
}

/** What an artist has in Reiya, which they change here. */
export function OwnMerchPage({ categories }: OwnMerchPageProps) {
  return (
    <Loaded
      atom={ownMerchAtom}
      failed={(unread) => (
        <NotLoaded {...unread} own={(never: never) => never} />
      )}
      keepsOlder
      waiting={<StudioBlockLoading height={320} />}
    >
      {(merch) => <Known categories={categories} merch={merch} />}
    </Loaded>
  );
}

/** First who they are, then what they make. */
function Known({
  categories,
  merch,
}: OwnMerchPageProps & { merch: OwnMerchType }) {
  const [, openItem] = useWindowInAddress("item");
  const [, openArtist] = useWindowInAddress("artist");
  const { artist, items } = merch;
  if (artist === null)
    return (
      <div className="w-full max-w-lg">
        <ArtistForm merch={merch} onDone={() => undefined} />
      </div>
    );
  return (
    <div className="flex w-full max-w-2xl flex-col gap-6">
      <OwnArtist artist={artist} onEdit={() => openArtist("edit")} />
      <OwnItems
        items={items}
        onAdd={() => openItem(NewItem)}
        onEdit={openItem}
      />
      <ReportsLink />
      <ArtistWindow merch={merch} />
      <ItemWindow categories={categories} merch={merch} />
    </div>
  );
}

function ArtistWindow({ merch }: { merch: OwnMerchType }) {
  const t = useWords();
  const [shown, show] = useWindowInAddress("artist");
  const close = () => show(null);
  return (
    <FormWindow
      isOpen={shown === "edit"}
      onClose={close}
      title={t("own.editArtist")}
    >
      <ArtistForm merch={merch} onDone={close} />
    </FormWindow>
  );
}

function ItemWindow({
  categories,
  merch: { items },
}: OwnMerchPageProps & { merch: OwnMerchType }) {
  const t = useWords();
  const [shown, show] = useWindowInAddress("item");
  const item = items.find(({ id }) => id === shown);
  const close = () => show(null);
  return (
    <FormWindow
      isOpen={shown === NewItem || item !== undefined}
      onClose={close}
      title={t(item ? "own.editItem" : "own.addItem")}
    >
      <ItemForm categories={categories} item={item} onDone={close} />
    </FormWindow>
  );
}
