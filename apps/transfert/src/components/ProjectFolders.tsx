import { Button } from "@astryxdesign/core/Button";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomValue } from "@effect/atom-react";
import { accessProviderOf } from "@shikanime-studio/app/access/scopes";
import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { projectPath } from "@shikanime-studio/vfs/drive";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { FolderClosed } from "lucide-react";
import { useState } from "react";
import { useWords } from "../i18n/messages";
import { authClient } from "../lib/auth-client";
import { ACCOUNTS_SITE } from "../lib/config";
import { projectsAtom } from "../lib/drive/drive-atoms";
import { messageOf } from "../lib/drive/drive-message";

/** The folders of the projects that someone is in, below their own files. */
export function ProjectFolders({ address = "/drive" }: { address?: string }) {
  const t = useWords();
  const language = useLanguage();
  const user = useStudioUser();
  const result = useAtomValue(projectsAtom);
  if (!user) return null;
  return (
    <section
      aria-labelledby="project-folders"
      className="border-border mt-10 flex flex-col gap-4 border-t pt-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="studio-label" id="project-folders">
            {t("projects.title")}
          </h2>
          <Text color="secondary" size="sm">
            {t("projects.lead")}
          </Text>
        </div>
        <Button
          href={`${ACCOUNTS_SITE}/settings/projects`}
          label={t("projects.manage")}
          size="sm"
          variant="secondary"
        />
      </div>
      {AsyncResult.matchWithError(result, {
        onInitial: () => null,
        onDefect: () => <Text size="sm">{t("problem.unknown")}</Text>,
        onError: (error) =>
          error._tag === "NotConnected" ? (
            <ConnectProjects address={address} />
          ) : (
            <Text size="sm">{t(...messageOf(error, language))}</Text>
          ),
        onSuccess: ({ value: folders }) =>
          folders.length === 0 ? (
            <Text color="secondary" size="sm">
              {t("projects.none")}
            </Text>
          ) : (
            <ul
              aria-label={t("projects.title")}
              className="m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2 lg:grid-cols-4"
            >
              {folders.map(({ id, name, owner, isMine }) => (
                <li
                  className="border-border bg-body flex min-w-0 items-center gap-2 border p-2"
                  key={id}
                >
                  <FolderClosed aria-hidden className="size-4 shrink-0" />
                  <span className="flex min-w-0 grow flex-col">
                    <Link className="truncate" href={projectPath(id)}>
                      {name}
                    </Link>
                    <span className="text-secondary truncate text-xs">
                      {isMine
                        ? t("projects.mine")
                        : t("projects.of", { name: owner })}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ),
      })}
    </section>
  );
}

/** Asks Accounts to let Transfert see the projects, and comes back here. */
export function ConnectProjects({ address }: { address: string }) {
  const t = useWords();
  const toast = useToast();
  const [isBusy, setIsBusy] = useState(false);
  const connect = async () => {
    setIsBusy(true);
    const { error } = await authClient.linkSocial({
      provider: accessProviderOf("projects"),
      callbackURL: address,
      errorCallbackURL: address,
    });
    // Otherwise the page is on its way to Accounts.
    if (!error) return;
    setIsBusy(false);
    toast({ body: t("projects.connectFailed"), type: "error" });
  };
  return (
    <div className="flex flex-col items-start gap-3">
      <Text size="sm">{t("projects.connectHint")}</Text>
      <Button
        isLoading={isBusy}
        label={t("projects.connect")}
        onClick={() => void connect()}
        variant="secondary"
      />
    </div>
  );
}
