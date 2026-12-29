import { Banner } from "@astryxdesign/core/Banner";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useSearch } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { messageOf } from "../../lib/drive/drive-message";
import { storageAtom } from "../../lib/storage/storage-atoms";
import { GoogleDrive } from "./GoogleDrive";

/** Where someone keeps their files, and how to have them somewhere else. */
export function StorageChoice({
  address,
}: {
  /** This page, to come back to from Google. */
  address: string;
}) {
  const t = useWords();
  const language = useLanguage();
  const result = useAtomValue(storageAtom);
  const { google } = useSearch({ strict: false });
  return (
    <div className="flex max-w-prose flex-col items-start gap-3">
      <Text size="sm">{t("storage.lead")}</Text>
      <Text color="secondary" size="sm">
        {t("storage.limits")}
      </Text>
      {google === "refused" ? (
        <Banner status="warning" title={t("storage.refused")} />
      ) : null}
      {AsyncResult.matchWithError(result, {
        onInitial: () => null,
        onDefect: () => <Text size="sm">{t("problem.unknown")}</Text>,
        onError: (error) => (
          <Text size="sm">{t(...messageOf(error, language))}</Text>
        ),
        onSuccess: ({ value }) => (
          <GoogleDrive address={address} storage={value} />
        ),
      })}
    </div>
  );
}
