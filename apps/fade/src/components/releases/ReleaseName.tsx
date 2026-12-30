import type { Release } from "../../lib/releases/releases";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useState } from "react";
import { useRenameRelease } from "../../hooks/releases/useRenameRelease";
import { useWords } from "../../i18n/messages";

/** A release can have a name beside its number. */
export function ReleaseName({ release }: { release: Release }) {
  const t = useWords();
  const before = release.name ?? "";
  const [name, setName] = useState(before);
  const { rename, isRenaming } = useRenameRelease(release);
  return (
    <form
      className="flex items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void rename(name);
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
        isLoading={isRenaming}
        label={t("release.saveName")}
        type="submit"
        variant="secondary"
      />
    </form>
  );
}
