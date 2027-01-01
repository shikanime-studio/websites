import type { Project } from "../../lib/projects/projects";
import { Banner } from "@astryxdesign/core/Banner";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useOnlineField } from "@shikanime-studio/foundation/use-online-only";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { boxStateAtom, setSyncAtom } from "../../lib/box/box-atoms";
import { boxNotices, boxStatus } from "../../lib/box/box-message";
import { BoxHelp } from "./BoxHelp";
import { SyncProgress } from "./SyncProgress";

/** Many notices say the same thing. */
const MaxNotices = 3;

/** Keeps a copy of the project in Boites, with all that is done to it. */
export function SyncProject({
  project,
  isNeeded = false,
}: {
  readonly project: Project;
  /** Whether others are in it, who only have what is in Boites. */
  readonly isNeeded?: boolean;
}) {
  const t = useWords();
  const onlineField = useOnlineField();
  const why = useWhy();
  const [setting, setSync] = useAtom(setSyncAtom);
  const isOn = project.sync === "on";
  return (
    <div className="flex flex-col items-start gap-3">
      <Switch
        {...(isNeeded && { description: t("box.needed") })}
        isDisabled={isOn && isNeeded}
        // It can always be turned off.
        {...(!isOn && onlineField)}
        isLoading={setting.waiting}
        label={t("box.sync")}
        onChange={(value) => setSync(value)}
        value={isOn}
      />
      {isOn && <SyncStatus />}
      {AsyncResult.isFailure(setting) && !setting.waiting && (
        <Banner status="error" title={why(setting.cause)} />
      )}
    </div>
  );
}

function SyncStatus() {
  const t = useWords();
  const state = useAtomValue(boxStateAtom);
  const notices = boxNotices(state, t);
  return (
    <>
      <SyncProgress>{boxStatus(state, t)}</SyncProgress>
      <BoxHelp state={state} />
      {notices.slice(0, MaxNotices).map((notice) => (
        <Banner key={notice} status="warning" title={notice} />
      ))}
      {notices.length > MaxNotices && (
        <Text type="supporting">
          {t("drive.moreNotices", { count: notices.length - MaxNotices })}
        </Text>
      )}
    </>
  );
}
