import type { GuestItem } from "../../lib/people/guests";
import { Button } from "@astryxdesign/core/Button";
import { useState } from "react";
import { useNewSortie } from "../../hooks/useNewSortie";
import { useWords } from "../../i18n/messages";
import { PeoplePanel } from "./PeoplePanel";
import { WhatPanel } from "./WhatPanel";
import { WhenPanel } from "./WhenPanel";

/** The full form: what it is, when and where, and who comes. */
export function NewSortieForm() {
  const t = useWords();
  const form = useNewSortie();
  const [unfinished, setUnfinished] = useState("");
  const [picked, setPicked] = useState<readonly GuestItem[]>([]);
  // Accounts is still telling their addresses.
  const isAdding = picked.length > 0;
  return (
    <form
      className="flex max-w-3xl flex-col gap-6"
      onSubmit={(event) => {
        // Someone who was typed and not found would stay behind unseen.
        if (unfinished || isAdding) event.preventDefault();
        else void form.submit(event);
      }}
    >
      <WhatPanel form={form} />
      <WhenPanel form={form} />
      <PeoplePanel
        form={form}
        onPicked={setPicked}
        onUnfinished={setUnfinished}
        picked={picked}
        unfinished={unfinished}
      />
      <div className="flex flex-col sm:items-start">
        <Button
          isLoading={form.isSubmitting || isAdding}
          label={t(form.isSubmitting ? "form.sending" : "form.submit")}
          size="lg"
          type="submit"
          variant="primary"
        />
      </div>
    </form>
  );
}
