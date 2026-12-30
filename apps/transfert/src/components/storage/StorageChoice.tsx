import { Text } from "@astryxdesign/core/Text";
import { useWords } from "../../i18n/messages";
import { StorageState } from "./StorageState";

/** Where someone keeps their files, and how to have them somewhere else. */
export function StorageChoice({
  address,
}: {
  /** This page, to come back to from Google. */
  address: string;
}) {
  const t = useWords();
  return (
    <div className="flex max-w-prose flex-col items-start gap-3">
      <Text size="sm">{t("storage.lead")}</Text>
      <Text color="secondary" size="sm">
        {t("storage.limits")}
      </Text>
      <StorageState address={address} />
    </div>
  );
}
