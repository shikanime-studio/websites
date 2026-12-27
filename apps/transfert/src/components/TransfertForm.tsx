import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtom } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import {
  formatBytes,
  PreviewGallery,
  PreviewLightbox,
} from "@shikanime-studio/preview";
import * as Atom from "effect/reactivity/Atom";
import { useMemo, useRef, useState } from "react";
import { useWords } from "../i18n/messages";
import { Phase, reduce } from "../lib/phase";
import { client } from "../rpc/client";
import { LinkReady } from "./LinkReady";

const FilePicker = ({
  onPick,
  message,
}: {
  onPick: (files: Array<File>) => void;
  message: string | undefined;
}) => {
  const t = useWords();
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        className="hidden"
        type="file"
        multiple
        ref={inputRef}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          if (files.length > 0) {
            onPick(files);
          }
        }}
      />
      <Button
        label={t("send.choose")}
        variant="primary"
        clickAction={() => inputRef.current?.click()}
        width="100%"
      />
      {message ? <Text color="secondary">{message}</Text> : null}
    </>
  );
};

/** The files that were chosen, each of which can be looked at. */
function PickedFiles({ picked }: { picked: readonly File[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const files = useMemo(
    () =>
      picked.map((source) => ({
        name: source.name,
        size: source.size,
        type: source.type,
        source,
      })),
    [picked],
  );
  if (files.length === 0) return null;
  return (
    <>
      <PreviewGallery files={files} onOpen={setOpen} />
      <PreviewLightbox files={files} onOpen={setOpen} open={open} />
    </>
  );
}

// Kept while another page shows, such as the settings: an upload goes on.
const phaseAtom = Atom.make<Phase>(Phase.Idle()).pipe(Atom.keepAlive);
const pickedAtom = Atom.make<readonly File[]>([]).pipe(Atom.keepAlive);

export function TransfertForm({ maxBytes }: { maxBytes: number }) {
  const t = useWords();
  const language = useLanguage();
  const [phase, setPhase] = useAtom(phaseAtom);
  const [picked, setPicked] = useAtom(pickedAtom);

  async function upload(files: Array<File>) {
    setPicked(files);
    const total = files.reduce((sum, file) => sum + file.size, 0);
    setPhase((current) =>
      reduce(current, { _tag: "pick", size: total, maxBytes }),
    );
    if (total > maxBytes) {
      return;
    }
    try {
      const { url } = await client.createTransfer({
        files: files.map((file) => ({
          filename: file.name,
          size: file.size,
        })),
      });
      const batchId = url.split("/").pop() ?? "";
      // File bodies cannot ride the JSON API envelope; each goes as a plain
      // POST to the bytes route, cookie-authenticated like everything else.
      for (const [position, file] of files.entries()) {
        const store = new FormData();
        store.set("file", file);
        const res = await fetch(`/api/t/${batchId}/${String(position)}`, {
          method: "POST",
          body: store,
        });
        if (!res.ok) {
          throw new Error(await res.text());
        }
      }
      setPhase((current) => reduce(current, { _tag: "linkReady", url }));
    } catch (error) {
      console.error(error);
      setPhase((current) => reduce(current, { _tag: "fail" }));
    }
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
      ? t(`send.${phase.reason}`, { limit: formatBytes(maxBytes, language) })
      : undefined;
  return (
    <div className="flex w-full flex-col gap-3">
      <FilePicker onPick={upload} message={message} />
      <PickedFiles picked={picked} />
    </div>
  );
}
