import type { TransferRow } from "../rpc/contract";
import { Badge } from "@astryxdesign/core/Badge";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { SignInButton, useStudioUser } from "@shikanime-studio/app/auth/client";
import { StudioLoading } from "@shikanime-studio/design";
import { createFileRoute } from "@tanstack/react-router";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { Trash2 } from "lucide-react";
import { useEffect } from "react";
import { Panel } from "../components/Panel";
import { TransfertForm } from "../components/TransfertForm";
import { useWords } from "../i18n/messages";
import { transfersAtom } from "../lib/transfers-atoms";
import { MAX_UPLOAD_SIZE, TRANSFER_TTL_DAYS } from "../lib/transfert";
import { client } from "../rpc/client";

const APP_NAME = "Transfert";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  const t = useWords();
  const user = useStudioUser();

  return (
    <Panel label={t("home.label")} title={APP_NAME}>
      <Text color="secondary">
        {t("home.lead", { days: TRANSFER_TTL_DAYS })}
      </Text>
      {user ? (
        <SignedInArea email={user.email} />
      ) : user === null ? (
        <div className="flex flex-col items-start gap-3">
          <SignInButton size="md" />
          <Text color="secondary" size="sm">
            {t("home.signIn")}
          </Text>
        </div>
      ) : (
        <StudioLoading />
      )}
    </Panel>
  );
}

/** How an app is called, from what Accounts knows it by. */
const appName = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);

function SignedInArea({ email }: { email: string }) {
  const t = useWords();
  const read = useAtomValue(transfersAtom);
  const transfers = isInitial(read) ? null : getOrElse(read, () => []);
  const refresh = useAtomRefresh(transfersAtom);

  const unseen = transfers?.some((row) => row.unseen > 0) ?? false;
  useEffect(() => {
    if (unseen) {
      client.markSeen().catch(() => {});
    }
  }, [unseen]);

  // One card per share link: batch files (`id/pos`) collapse onto `id`.
  const links = new Map<string, TransferRow>();
  for (const row of transfers ?? []) {
    const linkId = row.id.includes("/")
      ? row.id.slice(0, row.id.indexOf("/"))
      : row.id;
    const existing = links.get(linkId);
    if (existing) {
      links.set(linkId, {
        ...existing,
        downloads: existing.downloads + row.downloads,
        unseen: existing.unseen + row.unseen,
        size: existing.size + row.size,
      });
    } else {
      links.set(linkId, { ...row, id: linkId });
    }
  }
  const linkRows = [...links.values()];

  async function revoke(linkId: string) {
    await client.revokeTransfer(linkId);
    refresh();
  }

  return (
    <div className="flex w-full flex-col gap-5">
      <TransfertForm maxBytes={MAX_UPLOAD_SIZE} />
      {transfers === null ? <StudioLoading /> : null}
      {linkRows.length > 0 ? (
        <div className="flex w-full flex-col gap-2">
          <h2 className="studio-label">{t("home.transfers")}</h2>
          {linkRows.map((row) => (
            <div
              key={row.id}
              className="border-border flex w-full items-center justify-between gap-2 border-b py-2"
            >
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm">
                  {row.title || row.filename}
                </span>
                {row.sentWith ? (
                  <span className="text-secondary text-xs">
                    {t("home.sentWith", { app: appName(row.sentWith) })}
                  </span>
                ) : null}
              </span>
              <span className="flex shrink-0 items-center gap-2">
                {row.unseen > 0 ? (
                  <Badge
                    label={t("home.unseen", { count: row.unseen })}
                    variant="success"
                  />
                ) : (
                  <span className="text-secondary font-mono text-xs">
                    {t("home.downloads", { count: row.downloads })}
                  </span>
                )}
                <IconButton
                  icon={<Trash2 className="h-4 w-4" />}
                  label={t("home.revoke", { name: row.title || row.filename })}
                  onClick={() => revoke(row.id)}
                  size="sm"
                  tooltip={t("home.revokeHint")}
                  variant="ghost"
                />
              </span>
            </div>
          ))}
        </div>
      ) : null}
      <Text color="secondary" size="sm">
        {email}
      </Text>
    </div>
  );
}
