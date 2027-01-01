import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtom } from "@effect/atom-react";
import { useNavigate } from "@tanstack/react-router";
import { Effect, Exit } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { FileCode } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { liveSwitch } from "../../lib/live/live-modules";
import { openLiveAtom } from "../../lib/live/open-live";
import { pickCode } from "../../lib/photos/fs";

/** Adds the module of a file, and goes to its page, which says what it may do. */
export function OpenModule() {
  const t = useWords();
  const navigate = useNavigate();
  const [opened, open] = useAtom(openLiveAtom, { mode: "promiseExit" });
  const pick = async () => {
    const file = await Effect.runPromise(pickCode);
    if (!file) return;
    const exit = await open(file);
    if (Exit.isFailure(exit)) return;
    void navigate({
      ...{ to: "/modules/$module", params: { module: liveSwitch(exit.value) } },
      search: (before) => before,
    });
  };
  return (
    <div className="flex flex-col gap-2">
      <Button
        icon={<FileCode className="h-4 w-4" />}
        isLoading={opened.waiting}
        label={t("live.open")}
        onClick={() => void pick()}
        size="sm"
        variant="secondary"
      />
      {!opened.waiting &&
        AsyncResult.builder(opened)
          .onError(({ message }) => (
            <div role="alert">
              <Text type="supporting">{t("live.notOne", { message })}</Text>
            </div>
          ))
          .orNull()}
    </div>
  );
}
