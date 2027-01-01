import type { Review } from "@shikanime-studio/fade-sdk/shared-module";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useState } from "react";
import { useChange } from "../../hooks/sharing/useChange";
import { useWords } from "../../i18n/messages";
import { Market } from "../../lib/market/market-atoms";
import { Client } from "../../rpc/client";

/** Those that are off on every device, and the way to give them back. */
export function StoppedModules({ stopped }: Pick<Review, "stopped">) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const resume = useAtomSet(Client.mutation("resumeModule"), {
    mode: "promiseExit",
  });
  const { change, isChanging } = useChange();
  const [pressed, setPressed] = useState<string | null>(null);
  if (stopped.length === 0) return null;
  return (
    <section className="flex flex-col gap-1">
      <h2 className="studio-label m-0">{t("market.stoppedOnes")}</h2>
      <ul aria-label={t("market.stoppedOnes")} className="m-0 list-none p-0">
        {stopped.map(({ module, name, reason }) => (
          <li
            key={module}
            aria-label={name}
            className="border-border flex flex-wrap items-center gap-3 border-b py-2"
          >
            <div className="min-w-0 flex-1 basis-60">
              <p className="m-0 font-medium">{name}</p>
              <p className="studio-setting__hint m-0 wrap-anywhere">{reason}</p>
            </div>
            <Button
              isDisabled={isChanging}
              {...onlineOnly}
              isLoading={isChanging && pressed === module}
              label={t("market.resume", { name })}
              size="sm"
              variant="secondary"
              onClick={() => {
                setPressed(module);
                void change(() =>
                  resume({ payload: { module }, reactivityKeys: Market }),
                );
              }}
            >
              {t("market.resumeShort")}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
