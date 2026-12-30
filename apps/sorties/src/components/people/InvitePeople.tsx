import type { GuestItem } from "../../lib/people/guests";
import type { Guest } from "../../lib/sortie/sharing";
import { Button } from "@astryxdesign/core/Button";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useState } from "react";
import { useDetailCalls } from "../../hooks/useDetailCalls";
import { useHash } from "../../hooks/useHash";
import { useWords } from "../../i18n/messages";
import { GUESTS_HASH } from "../../lib/sortie/sharing";
import { GuestNames } from "../shoot/GuestNames";
import { GuestField } from "./GuestField";

/** Who was invited, and a field to change it, for who runs the sortie. */
export function InvitePeople({
  id,
  token,
  guests,
}: {
  id: string;
  token: string;
  guests: readonly Guest[];
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  // Back from Accounts, which was asked from inside the field.
  const isAsked = useHash() === GUESTS_HASH;
  const [isOpen, setIsOpen] = useState<boolean>();
  if (isOpen ?? isAsked) {
    return (
      <GuestEditor
        guests={guests}
        id={id}
        onDone={() => {
          setIsOpen(false);
        }}
        token={token}
      />
    );
  }
  return (
    <>
      <GuestNames guests={guests} />
      <div>
        <Button
          label={t("invitePeople.open")}
          onClick={() => {
            setIsOpen(true);
          }}
          size="sm"
          variant="secondary"
          {...onlineOnly}
        />
      </div>
    </>
  );
}

function GuestEditor({
  id,
  token,
  guests,
  onDone,
}: {
  id: string;
  token: string;
  guests: readonly Guest[];
  onDone: () => void;
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const { isBusy, saveGuests } = useDetailCalls({ id, token });
  const [chosen, setChosen] = useState(guests);
  const [picked, setPicked] = useState<readonly GuestItem[]>([]);
  const [unfinished, setUnfinished] = useState("");
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        // Someone who was typed and not found would stay behind unseen.
        if (unfinished || picked.length > 0) return;
        void saveGuests(chosen).then((isSaved) => {
          if (isSaved) onDone();
        });
      }}
    >
      <GuestField
        onChange={setChosen}
        onPicked={setPicked}
        onUnfinished={setUnfinished}
        picked={picked}
        unfinished={unfinished}
        value={chosen}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          // Accounts is still telling the address of someone.
          isLoading={isBusy || picked.length > 0}
          label={t("invitePeople.save")}
          type="submit"
          variant="secondary"
          {...onlineOnly}
        />
        <Button label={t("place.cancel")} onClick={onDone} variant="ghost" />
      </div>
    </form>
  );
}
