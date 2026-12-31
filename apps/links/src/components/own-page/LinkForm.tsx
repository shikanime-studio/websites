import type { WrittenLinkType } from "@shikanime-studio/links-sdk/contract";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { LinkUrl, WrittenLink } from "@shikanime-studio/links-sdk/contract";
import { tokenOfLink } from "@shikanime-studio/sorties-sdk/invitation";
import { Option, Schema } from "effect";
import { useState } from "react";
import { useSaveLink } from "../../hooks/useSaveLink";
import { useWords } from "../../i18n/messages";
import { SORTIES_SITE } from "../../lib/config";

const readUrl = Schema.decodeUnknownOption(LinkUrl);
const readWritten = Schema.decodeUnknownOption(WrittenLink);

const opensSortie = (typed: string) =>
  Option.isSome(
    Option.flatMap(readUrl(typed), (url) => tokenOfLink(SORTIES_SITE, url)),
  );

interface LinkFormProps {
  /** The link that is changed, or null for one that is not there yet. */
  id: string | null;
  before: WrittenLinkType;
  onDone: () => void;
}

/** What is typed, until it is on the page. */
function useWriting({ id, before, onDone }: LinkFormProps) {
  const [url, setUrl] = useState(before.url);
  const [name, setName] = useState(before.name);
  const [isRefused, setIsRefused] = useState(false);
  const { save, isSaving } = useSaveLink(id);
  const isSortie = opensSortie(url);
  const send = async () => {
    const written = readWritten({ url, name: isSortie ? "" : name });
    if (Option.isNone(written)) return setIsRefused(true);
    if (await save(written.value)) onDone();
  };
  const type = (typed: string) => {
    setUrl(typed);
    setIsRefused(false);
  };
  return { url, type, name, setName, isRefused, isSaving, isSortie, send };
}

/** The address and the name of a link. A sortie brings its name along. */
export function LinkForm(props: LinkFormProps) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const { url, type, name, setName, isRefused, isSaving, isSortie, send } =
    useWriting(props);
  return (
    <div className="flex flex-col gap-4">
      <TextInput
        hasAutoFocus
        label={t("link.url")}
        onChange={type}
        onEnter={() => void send()}
        placeholder={t("link.urlSample")}
        {...(isRefused && {
          status: { type: "error", message: t("link.urlWrong") },
        })}
        value={url}
      />
      <TextInput
        isDisabled={isSortie}
        label={t("link.name")}
        onChange={setName}
        onEnter={() => void send()}
        placeholder={t(isSortie ? "link.nameSortie" : "link.nameSample")}
        value={isSortie ? "" : name}
      />
      <Button
        isLoading={isSaving}
        label={t(props.id === null ? "link.addAction" : "link.save")}
        onClick={() => void send()}
        variant="primary"
        width="100%"
        {...onlineOnly}
      />
      {/* Below the key, so that nothing moves while they type. */}
      <p className="text-secondary text-sm" role="status">
        {isSortie ? t("link.sortieSeen") : null}
      </p>
    </div>
  );
}
