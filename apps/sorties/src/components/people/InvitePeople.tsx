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
import { SaveOrCancel } from "../page/SaveOrCancel";
import { GuestField } from "./GuestField";
import { GuestNames } from "./GuestNames";

/** Who was invited, and a field to change it, for who runs the sortie. */
export function InvitePeople({
  token,
  guests,
}: {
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
  token,
  guests,
  onDone,
}: {
  token: string;
  guests: readonly Guest[];
  onDone: () => void;
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const { isBusy, saveGuests } = useDetailCalls(token);
  const draft = useFormDraft(formDrafts.guests(token), guests);
  const [picked, setPicked] = useState<readonly GuestItem[]>([]);
  const [unfinished, setUnfinished] = useState("");
  const close = () => {
    draft.forget();
    onDone();
  };
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        // Someone who was typed and not found would stay behind unseen.
        if (unfinished || picked.length > 0) return;
        void saveGuests(draft.value).then((isSaved) => {
          if (isSaved) close();
        });
      }}
    >
      <GuestField
        onChange={draft.change}
        onPicked={setPicked}
        onUnfinished={setUnfinished}
        picked={picked}
        unfinished={unfinished}
        value={draft.value}
      />
      <SaveOrCancel
        // Accounts is still telling the address of someone.
        isSaving={isBusy || picked.length > 0}
        label={t("invitePeople.save")}
        onCancel={close}
        {...onlineOnly}
      />
    </form>
  );
}
