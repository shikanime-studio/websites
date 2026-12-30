import type { GuestItem } from "../../lib/people/guests";
import type { Guest } from "../../lib/sortie/sharing";
import { Button } from "@astryxdesign/core/Button";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useState } from "react";
import { useDetailCalls } from "../../hooks/useDetailCalls";
import { useFormDraft } from "../../hooks/useFormDraft";
import { usePageForm } from "../../hooks/usePageForm";
import { useWords } from "../../i18n/messages";
import { formDrafts } from "../../lib/draft";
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
  const { form, open } = usePageForm();
  if (form === "guests") {
    return (
      <GuestEditor
        guests={guests}
        id={id}
        onDone={() => {
          open(null);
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
            open("guests");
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
  const {
    value: chosen,
    change,
    forget,
  } = useFormDraft(formDrafts.guests(token), guests);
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
          if (!isSaved) return;
          forget();
          onDone();
        });
      }}
    >
      <GuestField
        onChange={change}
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
        <Button
          label={t("place.cancel")}
          onClick={() => {
            forget();
            onDone();
          }}
          variant="ghost"
        />
      </div>
    </form>
  );
}
