import type { SortieChoice } from "@shikanime-studio/sorties-sdk/files";
import { Button } from "@astryxdesign/core/Button";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { SendingFiles } from "@shikanime-studio/foundation/sending/sending-files";
import { startText } from "@shikanime-studio/sorties-sdk/start-text";
import { useState } from "react";
import { useSendPhotos } from "../../hooks/sortie/useSendPhotos";
import { useWords } from "../../i18n/messages";
import { Sending } from "../../lib/sorties/sending";
import { Needing } from "../attention/Needing";
import { NotSent } from "./NotSent";
import { SentToSortie } from "./SentToSortie";

/** One of the sorties, the nearest to today at first, and sending to it. */
export function ChooseSortie({
  sorties,
  count,
}: {
  sorties: readonly SortieChoice[];
  count: number;
}) {
  const t = useWords();
  const [token, setToken] = useState<string | null>(null);
  const { sending, sendTo, stop } = useSendPhotos(count);
  const chosen = sorties.find((one) => one.token === token) ?? sorties[0];
  if (Sending.$is("Sent")(sending)) {
    return <SentToSortie count={count} sortie={sending.sortie} />;
  }
  if (Sending.$is("Working")(sending)) {
    return <SendingFiles count={count} onStop={stop} step={sending.step} />;
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="max-h-72 overflow-y-auto">
        <RadioList
          isLabelHidden
          label={t("sortie.which")}
          onChange={setToken}
          value={chosen?.token ?? ""}
        >
          {sorties.map((sortie) => (
            <SortieItem key={sortie.token} sortie={sortie} />
          ))}
        </RadioList>
      </div>
      {sending.cause && chosen && (
        <NotSent cause={sending.cause} onAllowed={() => void sendTo(chosen)} />
      )}
      <Needing of="connection">
        {(off) => (
          <Button
            isDisabled={!chosen}
            {...off}
            label={t("sortie.send")}
            onClick={() => chosen && void sendTo(chosen)}
            variant="primary"
            width="100%"
          />
        )}
      </Needing>
    </div>
  );
}

/** When and where it is tells sorties of the same name apart. */
function SortieItem({ sortie }: { sortie: SortieChoice }) {
  const t = useWords();
  const language = formattingTag[useLanguage()];
  const { title, token, startsLocal, place } = sortie;
  const when =
    startsLocal === null
      ? t("sortie.noDate")
      : startText(startsLocal, language);
  return (
    <RadioListItem
      description={place ? `${when} · ${place}` : when}
      label={title}
      value={token}
    />
  );
}
