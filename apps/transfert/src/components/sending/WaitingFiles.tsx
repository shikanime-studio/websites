import type { SendFilesType } from "../../lib/waiting/send-files";
import { WaitingNote } from "@shikanime-studio/foundation/waiting-note";
import { useWords } from "../../i18n/messages";
import { outbox } from "../../lib/waiting/outbox";
import { LinkAttribute } from "../links/LinkRow";

/** The files on this device that have no link yet. */
export function WaitingFiles({
  transfers,
}: {
  transfers: readonly SendFilesType[];
}) {
  const t = useWords();
  if (transfers.length === 0) return null;
  return (
    <section
      aria-label={t("waiting.title")}
      className="flex w-full flex-col gap-2"
    >
      <h2 className="studio-label">{t("waiting.title")}</h2>
      {transfers.map(({ id, files }) => (
        <div
          key={id}
          {...{ [LinkAttribute]: id }}
          className="border-border flex w-full flex-col gap-2 border-b py-2"
        >
          <span className="truncate text-sm">
            {t("waiting.files", {
              name: files[0]?.filename ?? "",
              count: files.length,
            })}
          </span>
          <WaitingNote isAbout={(change) => change.id === id} outbox={outbox} />
        </div>
      ))}
    </section>
  );
}
