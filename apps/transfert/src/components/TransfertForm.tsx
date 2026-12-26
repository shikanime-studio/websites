import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { PreviewGallery, PreviewLightbox } from "@shikanime-studio/preview";
import { useMemo, useRef, useState } from "react";
import { client } from "../lib/api-client";
import { Phase, reduce } from "../lib/phase";

const FilePicker = ({
  onPick,
  message,
}: {
  onPick: (files: Array<File>) => void;
  message: string | undefined;
}) => {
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
        label="Choose files"
        variant="primary"
        clickAction={() => inputRef.current?.click()}
        className="w-full"
      />
      {message ? <Text color="secondary">{message}</Text> : null}
    </>
  );
};

const LinkReady = ({ url, onReset }: { url: string; onReset: () => void }) => {
  const [copied, setCopied] = useState(false);
  const full = `${window.location.origin}${url}`;
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <Heading level={2} type="display-3">
        Link ready
      </Heading>
      <code className="bg-surface w-full rounded-lg px-3 py-2 text-sm break-all">
        {full}
      </code>
      <Button
        label={copied ? "Copied!" : "Copy link"}
        variant="primary"
        clickAction={() => {
          navigator.clipboard.writeText(full).then(() => {
            setCopied(true);
            setTimeout(setCopied, 2000, false);
          });
        }}
        className="w-full"
      />
      <Button
        label="Send another"
        variant="secondary"
        clickAction={onReset}
        className="w-full"
      />
      <Text color="secondary" size="sm">
        Anyone with this link can download until it expires.
      </Text>
    </div>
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

export function TransfertForm({ maxBytes }: { maxBytes: number }) {
  const [phase, setPhase] = useState<Phase>(Phase.Idle());
  const [picked, setPicked] = useState<Array<File>>([]);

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
      setPhase((current) =>
        reduce(current, {
          _tag: "fail",
          message: error instanceof Error ? error.message : "Upload failed.",
        }),
      );
    }
  }

  if (phase._tag === "Done") {
    return (
      <div className="flex w-full flex-col gap-3">
        <LinkReady
          url={phase.url}
          onReset={() => {
            setPhase(Phase.Idle());
            setPicked([]);
          }}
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
          label={`Uploading ${String(picked.length)} file${picked.length === 1 ? "" : "s"}…`}
          variant="primary"
          className="w-full"
        />
        <PickedFiles picked={picked} />
      </div>
    );
  }
  const message = phase._tag === "Error" ? phase.message : undefined;
  return (
    <div className="flex w-full flex-col gap-3">
      <FilePicker onPick={upload} message={message} />
      <PickedFiles picked={picked} />
    </div>
  );
}
