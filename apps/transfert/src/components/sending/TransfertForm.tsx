import { Button } from "@astryxdesign/core/Button";
import { useAtom } from "@effect/atom-react";
import { MaxFiles } from "@shikanime-studio/app/access/transfer";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { formatBytes } from "@shikanime-studio/preview";
import * as Atom from "effect/reactivity/Atom";
import { useSendFiles } from "../../hooks/useSendFiles";
import { useWords } from "../../i18n/messages";
import { Phase, reduce, refusalOf } from "../../lib/phase";
import { LinkReady } from "../links/LinkReady";
import { FilePicker } from "./FilePicker";
import { PickedFiles } from "./PickedFiles";

// Kept while another page shows, such as the settings: an upload goes on.
const phaseAtom = Atom.make<Phase>(Phase.Idle()).pipe(Atom.keepAlive);
const pickedAtom = Atom.make<readonly File[]>([]).pipe(Atom.keepAlive);

/** Picks files, sends them, then gives the link to them. */
export function TransfertForm({ maxBytes }: { maxBytes: number }) {
  const t = useWords();
  const language = useLanguage();
  const [phase, setPhase] = useAtom(phaseAtom);
  const [picked, setPicked] = useAtom(pickedAtom);
  const send = useSendFiles();

  async function upload(files: Array<File>) {
    setPicked(files);
    setPhase((current) => reduce(current, { _tag: "pick", files, maxBytes }));
    if (refusalOf(files, maxBytes)) return;
    const event = await send(files);
    setPhase((current) => reduce(current, event));
    // They are in the list of what waits.
    if (event._tag === "wait") setPicked([]);
  }

  if (phase._tag === "Done") {
    return (
      <div className="flex w-full flex-col gap-3">
        <LinkReady
          again={t("send.again")}
          onAgain={() => {
            setPhase(Phase.Idle());
            setPicked([]);
          }}
          url={phase.url}
        />
        <PickedFiles picked={picked} />
      </div>
    );
  }
  if (phase._tag === "Uploading") {
    return (
      <div className="flex w-full flex-col gap-3">
        <Button
          isLoading
          label={t("send.uploading", { count: picked.length })}
          variant="primary"
          width="100%"
        />
        <PickedFiles picked={picked} />
      </div>
    );
  }
  const message =
    phase._tag === "Error"
      ? t(`send.${phase.reason}`, {
          count: MaxFiles,
          limit: formatBytes(maxBytes, language),
          name: phase.name ?? "",
        })
      : undefined;
  return (
    <div className="flex w-full flex-col gap-3">
      <FilePicker onPick={upload} message={message} />
      <PickedFiles picked={picked} />
    </div>
  );
}
