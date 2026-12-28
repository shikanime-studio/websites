import type { Delivery } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { FileInput } from "@astryxdesign/core/FileInput";
import { useLocale } from "@astryxdesign/core/i18n";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { accessProviderOf } from "@shikanime-studio/app/access/scopes";
import { MaxFileBytes, MaxFiles } from "@shikanime-studio/app/access/transfer";
import { useOnlineOnly } from "@shikanime-studio/app/use-online-only";
import { formatBytes } from "@shikanime-studio/preview/format-bytes";
import { Cause, Effect, Exit } from "effect";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { deliveriesAtom } from "../../lib/atoms";
import { authClient } from "../../lib/auth-client";
import { faultOf, FileNotSent, sendFiles } from "../../lib/delivery/send";
import { formatTimestamp } from "../../lib/format";
import { MORE_HASH } from "../../lib/sortie/sharing";
import { Client } from "../../rpc/client";
import { NotConnected, TransfertFull } from "../../rpc/contract";
import { Panel } from "../Panel";

/**
 * The files of a sortie, sent with Transfert. For the people who are on it: to
 * anyone else the server does not say that there are any.
 */
export function DeliveryPanel({
  sortieId,
  token,
}: {
  sortieId: number;
  token: string;
}) {
  const t = useWords();
  const found = getOrElse(useAtomValue(deliveriesAtom(token)), () => null);
  // What was allowed may have been taken back in Accounts since.
  const [isRefused, setIsRefused] = useState(false);
  if (!found) return null;
  const { canSend, isConnected, deliveries } = found;

  return (
    <Panel
      aside={<span className="studio-label">{deliveries.length}</span>}
      label={t("files.title")}
    >
      {deliveries.length === 0 ? (
        <p className="text-secondary text-sm">{t("files.none")}</p>
      ) : (
        <ul className="flex flex-col">
          {deliveries.map((delivery) => (
            <DeliveryRow
              delivery={delivery}
              key={delivery.id}
              onRefused={() => {
                setIsRefused(true);
              }}
              token={token}
            />
          ))}
        </ul>
      )}
      <p className="text-secondary text-xs">{t("files.who")}</p>
      {!canSend ? null : isConnected && !isRefused ? (
        <SendFiles
          onRefused={() => {
            setIsRefused(true);
          }}
          sortieId={sortieId}
          token={token}
        />
      ) : (
        <Connect />
      )}
    </Panel>
  );
}

function DeliveryRow({
  delivery,
  onRefused,
  token,
}: {
  delivery: Delivery;
  onRefused: () => void;
  token: string;
}) {
  const t = useWords();
  const lang = useLocale();
  const toast = useToast();
  const onlineOnly = useOnlineOnly();
  const [isBusy, setIsBusy] = useState(false);
  const removeDelivery = useAtomSet(Client.mutation("removeDelivery"), {
    mode: "promiseExit",
  });
  const { isExpired } = delivery;
  const date = formatTimestamp(delivery.expiresAt, lang);

  async function remove() {
    setIsBusy(true);
    const exit = await removeDelivery({
      payload: { id: delivery.id },
      reactivityKeys: [{ deliveries: [token] }],
    });
    setIsBusy(false);
    if (Exit.isSuccess(exit)) return;
    if (Cause.squash(exit.cause) instanceof NotConnected) onRefused();
    toast({ body: t("files.removeFailed"), type: "error" });
  }

  return (
    <li className="border-border flex flex-wrap items-center justify-between gap-3 border-b py-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm">
          {t("files.count", {
            count: delivery.fileCount,
            size: formatBytes(delivery.size, lang),
          })}
        </span>
        <span className="text-secondary text-xs">
          {isExpired
            ? t("files.expired", { date })
            : delivery.isReady
              ? t("files.until", { name: delivery.sender, date })
              : t("files.unfinished")}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          {...(isExpired || !delivery.isReady
            ? { isDisabled: true }
            : {
                href: delivery.url,
                rel: "noopener noreferrer",
                target: "_blank",
              })}
          label={t("files.open")}
          {...onlineOnly}
          size="sm"
          variant="secondary"
        />
        {delivery.isMine ? (
          <Button
            isLoading={isBusy}
            label={t("files.remove")}
            {...onlineOnly}
            onClick={() => {
              void remove();
            }}
            size="sm"
            variant="ghost"
          />
        ) : null}
      </div>
    </li>
  );
}

/** Asks Accounts to let Sorties send with Transfert. */
function Connect() {
  const t = useWords();
  const toast = useToast();
  const onlineOnly = useOnlineOnly();
  const [isBusy, setIsBusy] = useState(false);

  async function connect() {
    setIsBusy(true);
    const { error } = await authClient.linkSocial({
      provider: accessProviderOf("transfert"),
      callbackURL: `${window.location.pathname}${MORE_HASH}`,
      errorCallbackURL: window.location.pathname,
    });
    // Otherwise the page is on its way to Accounts.
    if (!error) return;
    setIsBusy(false);
    toast({ body: t("files.connectFailed"), type: "error" });
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-secondary text-sm">{t("files.connectHint")}</p>
      <Button
        isLoading={isBusy}
        label={t("files.connect")}
        {...onlineOnly}
        onClick={() => {
          void connect();
        }}
        variant="secondary"
      />
    </div>
  );
}

const isRefusal = (error: unknown) =>
  error instanceof NotConnected ||
  (error instanceof FileNotSent && error.status === 403);

function SendFiles({
  onRefused,
  sortieId,
  token,
}: {
  onRefused: () => void;
  sortieId: number;
  token: string;
}) {
  const t = useWords();
  const lang = useLocale();
  const toast = useToast();
  const onlineOnly = useOnlineOnly();
  /** Which file is on its way, out of how many. */
  const [sending, setSending] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const start = useAtomSet(Client.mutation("startDelivery"), {
    mode: "promise",
  });
  const finish = useAtomSet(Client.mutation("finishDelivery"), {
    mode: "promise",
  });
  const limits = {
    count: MaxFiles,
    size: formatBytes(MaxFileBytes, lang),
  };

  async function send(input: File | File[] | null) {
    const files = [input ?? []].flat();
    if (files.length === 0) return;
    const fault = faultOf(files);
    if (fault) {
      toast({
        body: t(fault.key, { ...limits, name: "", ...fault }),
        type: "error",
      });
      return;
    }
    const total = files.length;
    setSending({ done: 1, total });
    const deliveries = { deliveries: [token] };
    try {
      const { id } = await start({
        payload: {
          token,
          files: files.map(({ name, size }) => ({ name, size })),
        },
        reactivityKeys: [deliveries],
      });
      await Effect.runPromise(
        sendFiles(id, files, (position) => {
          setSending({ done: position + 1, total });
        }),
      );
      await finish({
        payload: { id },
        reactivityKeys: [deliveries, { sortie: [String(sortieId)] }, "sorties"],
      });
      toast({ body: t("files.sent"), type: "info" });
    } catch (error) {
      if (isRefusal(error)) onRefused();
      toast({
        body: t(error instanceof TransfertFull ? "files.full" : "files.failed"),
        type: "error",
      });
    } finally {
      setSending(null);
    }
  }

  return (
    <>
      <FileInput
        changeAction={send}
        description={onlineOnly.tooltip ?? t("files.sendHint", limits)}
        isDisabled={sending !== null || onlineOnly.isDisabled === true}
        isLoading={sending !== null}
        isMultiple
        label={t("files.send")}
        mode="dropzone"
        onChange={() => {}}
        value={null}
      />
      <p aria-live="polite" className="text-secondary text-sm empty:hidden">
        {sending ? t("files.sending", sending) : null}
      </p>
    </>
  );
}
