import type { MessageKey } from "../i18n/messages";
import type { NotificationList } from "../lib/types";
import { Card } from "@astryxdesign/core/Card";
import { IconButton } from "@astryxdesign/core/IconButton";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { useNavigate } from "@tanstack/react-router";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { useEffect, useRef, useState } from "react";
import { useWords } from "../i18n/messages";
import { notificationsAtom } from "../lib/atoms";
import { Client } from "../rpc/client";
import { Bell, Check } from "./icons";

export function NotificationsBell() {
  const t = useWords();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listed = useAtomValue(notificationsAtom);
  const notifications = getOrElse(listed, () => []);
  const markNotificationRead = useAtomSet(
    Client.mutation("markNotificationRead"),
    { mode: "promise" },
  );
  const markRead = (id: number) => {
    void markNotificationRead({
      payload: { id },
      reactivityKeys: ["notifications"],
    }).catch(() => {});
  };
  const unread = notifications.filter((item) => !item.isRead);

  useEffect(() => {
    if (!open) {
      return;
    }
    function handlePointerDown(event: PointerEvent) {
      const target = event.target;
      if (
        containerRef.current &&
        target instanceof Node &&
        !containerRef.current.contains(target)
      ) {
        setOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  async function markAllRead(items: NotificationList) {
    await Promise.all(
      items.filter((item) => !item.isRead).map((item) => markRead(item.id)),
    );
  }

  return (
    <div className="relative" ref={containerRef}>
      <div className="relative">
        <IconButton
          aria-expanded={open}
          aria-label={t("nav.notifications")}
          icon={<Bell />}
          label={t("nav.notifications")}
          onClick={() => {
            setOpen((current) => !current);
          }}
          size="sm"
          tooltip={t("nav.notifications")}
          variant="ghost"
        />
        {unread.length > 0 ? (
          <span
            aria-hidden="true"
            className="studio-led pointer-events-none absolute top-1 right-1"
          />
        ) : null}
      </div>

      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-[min(92vw,344px)] overflow-hidden">
          <Card padding={0}>
            <div className="border-border flex items-center justify-between border-b px-4 py-3">
              <div>
                <p className="text-primary text-[13.5px] font-semibold">
                  {t("notif.title")}
                </p>
                {isInitial(listed) ? null : (
                  <p className="text-secondary text-[11.5px]">
                    {unread.length > 0
                      ? t("notif.unread", { count: String(unread.length) })
                      : t("notif.empty")}
                  </p>
                )}
              </div>
              {unread.length > 0 ? (
                <button
                  className="text-accent text-[11.5px] font-semibold hover:underline"
                  onClick={() => {
                    markAllRead(notifications).catch(() => {});
                  }}
                  type="button"
                >
                  {t("notif.markAllRead")}
                </button>
              ) : null}
            </div>

            {isInitial(listed) ? (
              <StudioLoading />
            ) : notifications.length > 0 ? (
              <ul className="max-h-[320px] overflow-y-auto p-1.5">
                {notifications.slice(0, 8).map((item) => {
                  const key = notificationKey(item.type);
                  return (
                    <li key={item.id}>
                      <button
                        className={`hover:bg-muted flex w-full items-start gap-2.5 p-2.5 text-left transition-colors ${
                          item.isRead ? "opacity-55" : ""
                        }`}
                        onClick={() => {
                          markRead(item.id);
                          setOpen(false);
                          if (item.relatedId !== null) {
                            void navigate({
                              to: "/sorties/$id",
                              params: { id: String(item.relatedId) },
                            });
                          }
                        }}
                        type="button"
                      >
                        <span
                          className="mt-1.5 size-1.5 shrink-0 rounded-full"
                          style={{
                            background: item.isRead
                              ? "var(--color-border-emphasized)"
                              : "var(--color-accent)",
                          }}
                        />
                        <span className="min-w-0">
                          <span className="text-primary block text-[12.5px] font-semibold">
                            {key ? t(key) : item.title}
                          </span>
                          <span className="text-secondary mt-0.5 block truncate text-[11.5px]">
                            {item.message}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="px-4 py-8 text-center">
                <span
                  className="text-secondary mx-auto flex size-9 items-center justify-center"
                  style={{ background: "var(--color-background-muted)" }}
                >
                  <Check size={16} />
                </span>
                <p className="text-secondary mt-2 text-[12.5px]">
                  {t("notif.empty")}
                </p>
              </div>
            )}
          </Card>
        </div>
      ) : null}
    </div>
  );
}

/** Those from before the merge with Hikari start with `commission_`. */
const NOTIFICATION_KEYS: Readonly<Record<string, MessageKey>> = {
  sortie_requested: "notif.sortie_requested",
  sortie_accepted: "notif.sortie_accepted",
  sortie_scheduled: "notif.sortie_scheduled",
  sortie_completed: "notif.sortie_completed",
  sortie_delivered: "notif.sortie_delivered",
  photos_added: "notif.photos_added",
  photos_ready: "notif.photos_ready",
};

/** Notifications from before the two apps became one. */
const FROM_HIKARI = /^commission_/;

function notificationKey(type: string): MessageKey | null {
  return NOTIFICATION_KEYS[type.replace(FROM_HIKARI, "sortie_")] ?? null;
}
