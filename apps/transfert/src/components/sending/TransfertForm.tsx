import type { Draft } from "@shikanime-studio/foundation/sending/draft";
import { Text } from "@astryxdesign/core/Text";
import { useAtom } from "@effect/atom-react";
import { detailsOf, noDraft } from "@shikanime-studio/foundation/sending/draft";
import { LinkReady } from "@shikanime-studio/foundation/sending/link-ready";
import { addressesIn } from "@shikanime-studio/sdk/recipients";
import * as Atom from "effect/reactivity/Atom";
import { useDroppedFiles } from "../../hooks/useDroppedFiles";
import { useSendFiles } from "../../hooks/useSendFiles";
import { useWords } from "../../i18n/messages";
import { Phase, reduce } from "../../lib/phase";
import { LinkEmails } from "../emailing/LinkEmails";
import { ChosenFiles } from "./ChosenFiles";
import { FilePicker } from "./FilePicker";
import { PickedFiles } from "./PickedFiles";
import { SendingProgress } from "./SendingProgress";

// Kept while another page shows, such as the settings: an upload goes on.
const phaseAtom = Atom.make<Phase>(Phase.Idle()).pipe(Atom.keepAlive);
const pickedAtom = Atom.make<readonly File[]>([]).pipe(Atom.keepAlive);
const draftAtom = Atom.make<Draft>(noDraft).pipe(Atom.keepAlive);

/** Picks files, says what they are, sends them, then gives the link to them. */
export function TransfertForm({ maxBytes }: { maxBytes: number }) {
  const t = useWords();
  const [phase, setPhase] = useAtom(phaseAtom);
  const [picked, setPicked] = useAtom(pickedAtom);
  const [draft, setDraft] = useAtom(draftAtom);
  const send = useSendFiles();

  const choose = (files: readonly File[]) => {
    setPicked(files);
    setPhase((current) => reduce(current, { _tag: "pick", files, maxBytes }));
  };
  const add = (files: readonly File[]) => {
    if (files.length > 0) choose([...picked, ...files]);
  };
  const forget = () => {
    setPicked([]);
    setDraft(noDraft);
  };
  const isChoosing = phase._tag === "Idle" || phase._tag === "Chosen";
  const isOver = useDroppedFiles((files) => {
    if (isChoosing) add(files);
  });

  async function upload() {
    setPhase((current) => reduce(current, { _tag: "send" }));
    const event = await send(
      picked,
      detailsOf(draft),
      addressesIn(draft.recipients).addresses,
    );
    setPhase((current) => reduce(current, event));
    // They are in the list of what waits.
    if (event._tag === "wait") forget();
    // Nobody can read it any more once it is on its way.
    if (event._tag === "linkReady") setDraft(noDraft);
  }

  switch (phase._tag) {
    case "Idle":
      return (
        <div
          className={`border-border flex w-full flex-col gap-3 border border-dashed p-4 ${isOver ? "bg-surface" : ""}`}
        >
          <FilePicker label={t("send.choose")} onPick={add} variant="primary" />
          <span className="hidden text-center pointer-fine:block">
            <Text color="secondary" size="sm">
              {t("send.drop")}
            </Text>
          </span>
        </div>
      );
    case "Chosen":
      return (
        <ChosenFiles
          draft={draft}
          files={picked}
          maxBytes={maxBytes}
          onAdd={add}
          onDraft={setDraft}
          onRemove={(index) => choose(picked.filter((_, at) => at !== index))}
          onSend={() => void upload()}
          phase={phase}
        />
      );
    case "Uploading":
      return (
        <div className="flex w-full flex-col gap-3">
          <SendingProgress picked={picked} />
          <PickedFiles picked={picked} />
        </div>
      );
    case "Done":
      return (
        <div className="flex w-full flex-col gap-3">
          <LinkReady
            hasPassword={phase.access === "password"}
            again={t("send.again")}
            onAgain={() => {
              setPhase(Phase.Idle());
              forget();
            }}
            url={`${window.location.origin}/t/${phase.id}`}
          />
          <LinkEmails id={phase.id} />
          <PickedFiles picked={picked} />
        </div>
      );
  }
}
