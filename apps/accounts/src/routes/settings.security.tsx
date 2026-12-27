import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";
import {
  useAtomRefresh,
  useAtomSuspense,
  useAtomValue,
} from "@effect/atom-react";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import * as stylex from "@stylexjs/stylex";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Effect } from "effect";
import { getOrElse } from "effect/reactivity/AsyncResult";
import {
  ArrowLeft,
  KeyRound,
  MonitorSmartphone,
  SquareArrowOutUpRight,
} from "lucide-react";
import { Suspense, useState } from "react";
import { useWords } from "../i18n/messages";
import {
  accountsAtom,
  authorizedClientsAtom,
  sessionsAtom,
} from "../lib/atoms";
import { authClient, session as studio } from "../lib/auth-client";
import { run } from "../rpc/client";

const styles = stylex.create({
  clip: { overflow: "hidden" },
});

const GOOGLE = "Google";

const BROWSERS: Array<[RegExp, string]> = [
  [/Edg\/[\d.]+/, "Edge"],
  [/OPR\/[\d.]+/, "Opera"],
  [/Firefox\/[\d.]+/, "Firefox"],
  [/Chrome\/[\d.]+/, "Chrome"],
  [/Safari\/[\d.]+/, "Safari"],
];

const SYSTEMS: Array<[RegExp, string]> = [
  [/Windows NT/, "Windows"],
  [/Android/, "Android"],
  [/iPhone|iPad/, "iOS"],
  [/Mac OS X/, "macOS"],
  [/Linux/, "Linux"],
];

export const Route = createFileRoute("/settings/security")({
  // Theirs alone, and read with the cookies of the browser.
  ssr: "data-only",
  component: SecuritySettingsPage,
});

function SecuritySettingsPage() {
  const t = useWords();
  const language = useLanguage();
  const day = (when: Date | string | number) =>
    new Date(when).toLocaleDateString(formattingTag[language]);
  const session = getOrElse(useAtomValue(studio.sessionAtom), () => null);
  const currentSessionId = session?.session?.id ?? null;
  const refreshSessions = useAtomRefresh(sessionsAtom);
  const toast = useToast();
  const refreshClients = useAtomRefresh(authorizedClientsAtom);
  const sessions = useAtomSuspense(sessionsAtom).value;
  const accounts = useAtomSuspense(accountsAtom).value;
  const clients = getOrElse(useAtomSuspense(authorizedClientsAtom), () => []);
  const [signingOut, setSigningOut] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);

  async function signOutOthers() {
    setSigningOut(true);
    const program = Effect.gen(function* () {
      yield* Effect.tryPromise({
        try: () => authClient.revokeOtherSessions(),
        catch: () => {
          toast({ body: t("security.signOutOthersFailed"), type: "error" });
          return null;
        },
      });
      yield* Effect.sync(() => {
        refreshSessions();
      });
    }).pipe(Effect.ensuring(Effect.sync(() => setSigningOut(false))));
    await Effect.runPromise(program);
  }

  async function revokeClient(clientId: string) {
    setRevoking(clientId);
    const program = Effect.gen(function* () {
      yield* Effect.tryPromise({
        try: () => run((client) => client("revokeClientAccess", { clientId })),
        catch: () => {
          toast({ body: t("security.removeFailed"), type: "error" });
          return null;
        },
      });
      yield* Effect.sync(() => {
        refreshClients();
      });
    }).pipe(Effect.ensuring(Effect.sync(() => setRevoking(null))));
    await Effect.runPromise(program);
  }

  function describeSessionDevice(userAgent: string | null | undefined): string {
    const ua = userAgent ?? "";
    const browser = BROWSERS.find(([pattern]) => pattern.test(ua))?.[1];
    const system = SYSTEMS.find(([pattern]) => pattern.test(ua))?.[1];
    if (browser && system) {
      return t("security.device", { browser, system });
    }
    return t("security.unknownDevice");
  }

  function describeProvider(id: string): string {
    if (id === "google") return GOOGLE;
    return id === "credential" ? t("security.password") : id;
  }

  const otherSessions = (sessions ?? []).filter(
    (item) => item.id !== currentSessionId,
  );
  const authorizedClients = clients ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <Link
          to="/settings"
          className="text-secondary hover:text-primary flex w-fit items-center gap-1.5 text-sm font-medium transition-colors"
        >
          <ArrowLeft size={16} aria-hidden />
          {t("center")}
        </Link>
        <div className="flex flex-col gap-2">
          <h1 className="studio-heading">{t("security")}</h1>
          <Text size="sm" color="secondary">
            {t("security.lead")}
          </Text>
        </div>
      </div>

      <Suspense fallback={<Skeleton height={160} />}>
        <Card padding={0} xstyle={styles.clip}>
          <div className="flex items-start gap-4 px-5 py-5">
            <span className="border-border text-primary border mt-0.5 flex size-10 shrink-0 items-center justify-center">
              <MonitorSmartphone size={18} aria-hidden />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <Text weight="semibold">{t("security.devices")}</Text>
                  <Text size="sm" color="secondary">
                    {t("security.devicesHint")}
                  </Text>
                </div>
                {otherSessions.length > 0 ? (
                  <Button
                    label={t("security.signOutOthers")}
                    variant="secondary"
                    size="sm"
                    isDisabled={signingOut}
                    onClick={() => {
                      void signOutOthers();
                    }}
                  />
                ) : null}
              </div>

              <Divider />

              <ul className="flex flex-col">
                <li className="flex items-center justify-between gap-4 py-3">
                  <div className="flex flex-col gap-0.5">
                    <Text size="sm" weight="medium">
                      {t("security.thisDevice")}
                    </Text>
                    <Text size="sm" color="secondary">
                      {t("security.current")}
                    </Text>
                  </div>
                  <Badge variant="neutral" label={t("security.active")} />
                </li>
                {otherSessions.map((item) => (
                  <li
                    key={item.id}
                    className="border-border flex items-center justify-between gap-4 border-t py-3"
                  >
                    <div className="flex flex-col gap-0.5">
                      <Text size="sm" weight="medium">
                        {describeSessionDevice(item.userAgent)}
                      </Text>
                      <Text size="sm" color="secondary">
                        {t("security.signedIn", { date: day(item.createdAt) })}
                        {item.ipAddress ? ` · ${item.ipAddress}` : ""}
                      </Text>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Card>

        <Card padding={0} xstyle={styles.clip}>
          <div className="flex items-start gap-4 px-5 py-5">
            <span className="border-border text-primary border mt-0.5 flex size-10 shrink-0 items-center justify-center">
              <SquareArrowOutUpRight size={18} aria-hidden />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <div className="flex flex-col gap-1">
                <Text weight="semibold">{t("apps")}</Text>
                <Text size="sm" color="secondary">
                  {t("security.appsHint")}
                </Text>
              </div>

              {authorizedClients.length === 0 ? (
                <div className="bg-body flex flex-col gap-1 px-4 py-3">
                  <Text size="sm" weight="medium">
                    {t("security.noApps")}
                  </Text>
                  <Text size="sm" color="secondary">
                    {t("security.noAppsHint")}
                  </Text>
                </div>
              ) : (
                <ul className="flex flex-col">
                  {authorizedClients.map((client, index) => (
                    <li
                      key={client.clientId}
                      className={
                        index === 0
                          ? "flex flex-col gap-3 py-3"
                          : "border-border flex flex-col gap-3 border-t py-3"
                      }
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex min-w-0 flex-col gap-1">
                          <Text size="sm" weight="medium">
                            {client.name ?? client.clientId}
                          </Text>
                          <Text size="sm" color="secondary">
                            {client.authorizedAt
                              ? t("security.authorized", {
                                  date: day(client.authorizedAt),
                                })
                              : t("security.authorizedUndated")}
                          </Text>
                        </div>
                        <Button
                          label={t("security.removeAccess")}
                          variant="secondary"
                          size="sm"
                          isDisabled={revoking === client.clientId}
                          onClick={() => {
                            void revokeClient(client.clientId);
                          }}
                        />
                      </div>
                      {client.scopes.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {client.scopes.map((scope) => (
                            <Badge
                              key={scope}
                              variant="neutral"
                              label={scope}
                            />
                          ))}
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Card>

        <Card padding={0} xstyle={styles.clip}>
          <div className="flex items-start gap-4 px-5 py-5">
            <span className="border-border text-primary border mt-0.5 flex size-10 shrink-0 items-center justify-center">
              <KeyRound size={18} aria-hidden />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Text weight="semibold">{t("security.methods")}</Text>
              <Text size="sm" color="secondary">
                {t("security.methodsHint")}
              </Text>
              <div className="flex flex-wrap gap-2">
                {(accounts ?? []).length === 0 ? (
                  <Badge variant="neutral" label={GOOGLE} />
                ) : (
                  (accounts ?? []).map((item) => (
                    <Badge
                      key={item.id}
                      variant="neutral"
                      label={describeProvider(item.providerId)}
                    />
                  ))
                )}
              </div>
            </div>
          </div>
        </Card>
      </Suspense>
    </div>
  );
}
