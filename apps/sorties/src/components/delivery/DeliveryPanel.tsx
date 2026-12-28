import type { ReactNode } from "react";
import type { Delivery } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { FileInput } from "@astryxdesign/core/FileInput";
import { useLocale } from "@astryxdesign/core/i18n";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { MaxFileBytes, MaxFiles } from "@shikanime-studio/app/access/transfer";
import { useOnlineOnly } from "@shikanime-studio/app/use-online-only";
import { formatBytes } from "@shikanime-studio/preview/format-bytes";
import { Cause, Effect, Exit } from "effect";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { deliveriesAtom } from "../../lib/atoms";
import { faultOf, FileNotSent, sendFiles } from "../../lib/delivery/send";
import { formatTimestamp } from "../../lib/format";
import { Client } from "../../rpc/client";
import { NotConnected, TransfertFull } from "../../rpc/contract";
import { Panel } from "../Panel";
import { Connect } from "./Connect";

/**
 * The files of a sortie, sent with Transfert for a week. For the people who are
 * on it: to anyone else the server does not say that there are any.
 */
export function DeliveryPanel({
  children,
  isOver = false,
  sortieId,
  token,
}: {
  /** Below what there is to send with. */
  children?: ReactNode;
  /** New files go to a folder: only what was sent before it is left to show. */
  isOver?: boolean;
  sortieId: number;
  token: string;
}) {
  const t = useWords();
  const found = getOrElse(useAtomValue(deliveriesAtom(token)), () => null);
  // What was allowed may have been taken back in Accounts since.
  const [isRefused, setIsRefused] = useState(false);
  if (!found || (isOver && found.deliveries.length === 0)) return null;
  const { canSend, isConnected, deliveries } = found;

  return (
    <Panel
      aside={<span className="studio-label">{deliveries.length}</span>}
      label={t(isOver ? "folder.before" : "files.title")}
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
      {isOver || !canSend ? null : isConnected && !isRefused ? (
        <SendFiles
          onRefused={() => {
            setIsRefused(true);
          }}
          sortieId={sortieId}
          token={token}
        />
      ) : (
        <Connect
          access="transfert"
          hint={t("files.connectHint")}
          label={t("files.connect")}
        />
      )}
      {children}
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
