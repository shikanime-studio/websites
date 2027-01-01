import type { Module } from "../../lib/plugins/modules";
import { Banner } from "@astryxdesign/core/Banner";
import { Switch } from "@astryxdesign/core/Switch";
import { useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useSyncModule } from "../../hooks/plugins/useSyncModule";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { boitesAtom } from "../../lib/drive/drive-atoms";
import { driveProblem } from "../../lib/drive/drive-message";
import { keptStateAtom } from "../../lib/kept/kept-atoms";
import { keyOf } from "../../lib/plugins/modules";
import { SyncProgress } from "../box/SyncProgress";
import { OtherVersion } from "./OtherVersion";

/** Has a module that someone added on their other devices too, or only here. */
export function SyncModule({ module, name }: { module: Module; name: string }) {
  const key = keyOf(module);
  return key === undefined ? null : <SyncAdded name={name} of={key} />;
}

function SyncAdded({ of, name }: { of: string; name: string }) {
  const t = useWords();
  const why = useWhy();
  const { field, isOn, place, setting, sync } = useSyncModule(of);
  const { stopped } = useAtomValue(keptStateAtom);
  return (
    <div className="flex flex-col items-start gap-1">
      <Switch
        {...field}
        isLoading={setting.waiting}
        label={t("box.sync")}
        onChange={(value) => void sync(value)}
        value={isOn}
      />
      <SyncProgress>
        {place === "syncing" && !stopped ? t("sync.busy") : null}
      </SyncProgress>
      {isOn && <Stopped />}
      {AsyncResult.isFailure(setting) && !setting.waiting && (
        <Banner status="error" title={why(setting.cause)} />
      )}
      <OtherVersion name={name} of={of} />
    </div>
  );
}

/** Why Boites doesn't have it yet. */
function Stopped() {
  const t = useWords();
  const boites = useAtomValue(boitesAtom);
  const { stopped } = useAtomValue(keptStateAtom);
  if (!boites || !stopped) return null;
  return <Banner status="warning" title={t(driveProblem(stopped, boites))} />;
}
