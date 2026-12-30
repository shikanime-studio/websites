import type { Release } from "../../lib/releases/releases";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom } from "@effect/atom-react";
import { Cause, Exit } from "effect";
import { useState } from "react";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { renameReleaseAtom } from "../../lib/releases/release-atoms";

/** A release can have a name beside its number. */
export function ReleaseName({ release }: { release: Release }) {
  const t = useWords();
  const why = useWhy();
  const before = release.name ?? "";
  const [name, setName] = useState(before);
  const [renaming, rename] = useAtom(renameReleaseAtom, {
    mode: "promiseExit",
  });
  const toast = useToast();
  return (
    <form
      className="flex items-end gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const exit = await rename({ release, name });
        if (Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause)) {
          toast({
            body: why(exit.cause, t("release.renameFailed")),
            type: "error",
          });
        }
      }}
    >
      <div className="min-w-0 flex-1">
        <TextInput
          label={t("release.name")}
          onChange={setName}
          value={name}
          width="100%"
        />
      </div>
      <Button
        isDisabled={name.trim() === before}
        isLoading={renaming.waiting}
        label={t("release.saveName")}
        type="submit"
        variant="secondary"
      />
    </form>
  );
}
