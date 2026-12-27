import { Badge } from "@astryxdesign/core/Badge";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Text } from "@astryxdesign/core/Text";
import { createFileRoute } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Panel } from "../components/Panel";
import { SignInButton } from "../components/SignInButton";
import { TransfertForm } from "../components/TransfertForm";
import { useWords } from "../i18n/messages";
import { client } from "../lib/api-client";
import { MAX_UPLOAD_SIZE, TRANSFER_TTL_DAYS } from "../lib/transfert";

const APP_NAME = "Transfert";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  const t = useWords();
  const [user, setUser] = useState<{
    name: string;
    email: string;
    image?: string | null;
  } | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    client
      .getSession()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setReady(true));
  }, []);

  return (
    <Panel label={t("home.label")} title={APP_NAME}>
      <Text color="secondary">
        {t("home.lead", { days: TRANSFER_TTL_DAYS })}
      </Text>
      {user ? (
        <SignedInArea email={user.email} />
      ) : ready ? (
        <div className="flex flex-col items-start gap-3">
          <SignInButton size="md" />
          <Text color="secondary" size="sm">
            {t("home.signIn")}
          </Text>
        </div>
      ) : null}
    </Panel>
  );
}

interface TransferRow {
  id: string;
  filename: string;
  size: number;
  downloads: number;
  unseen: number;
  expiresAt: string;
}

function SignedInArea({ email }: { email: string }) {
  const t = useWords();
  const [transfers, setTransfers] = useState<Array<TransferRow>>([]);

  const refresh = () =>
    client
      .listMyTransfers()
      .then(setTransfers)
      .catch(() => setTransfers([]));

  useEffect(() => {
    refresh();
  }, []);

  const unseen = transfers.some((row) => row.unseen > 0);
  useEffect(() => {
    if (unseen) {
      client.markSeen().catch(() => {});
    }
  }, [unseen]);

  // One card per share link: batch files (`id/pos`) collapse onto `id`.
  const links = new Map<string, TransferRow>();
  for (const row of transfers) {
    const linkId = row.id.includes("/")
      ? row.id.slice(0, row.id.indexOf("/"))
      : row.id;
    const existing = links.get(linkId);
    if (existing) {
      existing.downloads += row.downloads;
      existing.unseen += row.unseen;
      existing.size += row.size;
    } else {
      links.set(linkId, { ...row, id: linkId });
    }
  }
  const linkRows = [...links.values()];

  async function revoke(linkId: string) {
    await client.revokeTransfer(linkId);
    setTransfers((current) =>
      current.filter(
        (row) => row.id !== linkId && !row.id.startsWith(`${linkId}/`),
      ),
    );
  }

  return (
    <div className="flex w-full flex-col gap-5">
      <TransfertForm maxBytes={MAX_UPLOAD_SIZE} />
      {linkRows.length > 0 ? (
        <div className="flex w-full flex-col gap-2">
          <h2 className="studio-label">{t("home.transfers")}</h2>
          {linkRows.map((row) => (
            <div
              key={row.id}
              className="border-border flex w-full items-center justify-between gap-2 border-b py-2"
            >
              <span className="truncate text-sm">{row.filename}</span>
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
                  label={t("home.revoke", { name: row.filename })}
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
