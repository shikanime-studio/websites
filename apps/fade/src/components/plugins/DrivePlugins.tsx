import type { DriveEffect } from "../../lib/drive/drive-effects";
import type { Drive } from "../../lib/drive/drives";
import { Button } from "@astryxdesign/core/Button";
import { Switch } from "@astryxdesign/core/Switch";
import {
  useAtom,
  useAtomMount,
  useAtomSet,
  useAtomValue,
} from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { StudioSettingsGroup } from "@shikanime-studio/design/settings";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { Cloud, Trash2 } from "lucide-react";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { connectedDriveAtom } from "../../lib/drive/drive-atoms";
import {
  driveEffectsAtom,
  effectsInDriveAtom,
  isSentAtom,
  removeOfferAtom,
} from "../../lib/drive/drive-effects-atoms";
import { driveProblem } from "../../lib/drive/drive-message";
import { effectActionAtom } from "../../lib/effects/write-effects";
import { settingActionAtom } from "../../lib/settings";
import { ConnectAgain } from "../drive/ConnectAgain";

/** Effects on their way to another device, and those that wait on this one. */
export function DrivePlugins() {
  const t = useWords();
  useAtomMount(driveEffectsAtom);
  const drive = useAtomValue(connectedDriveAtom);
  const isSent = useAtomValue(isSentAtom);
  const setSetting = useAtomSet(settingActionAtom);
  return (
    <StudioSettingsGroup title={t("plugins.inDrive")}>
      <Switch
        description={
          drive
            ? t("plugins.sendWhy", { drive: drive.name })
            : t("plugins.sendNoDrive")
        }
        isDisabled={!drive}
        label={t("plugins.sendToDrive")}
        labelIcon={Cloud}
        labelPosition="start"
        labelSpacing="spread"
        value={isSent && drive !== null}
        onChange={(value) =>
          setSetting({ _tag: "set", id: "effectsInDrive", value })
        }
      />
      {drive && <Offers drive={drive} />}
    </StudioSettingsGroup>
  );
}

function Offers({ drive }: { drive: Drive }) {
  const t = useWords();
  const { offers, stopped, isRead } = useAtomValue(effectsInDriveAtom);
  return (
    <>
      <div role="status" className="studio-setting__hint empty:hidden">
        {stopped
          ? t(driveProblem(stopped, drive))
          : isRead && offers.length === 0 && t("plugins.driveNone")}
      </div>
      {stopped?._tag === "Denied" && drive.isRenewed && (
        <ConnectAgain drive={drive} />
      )}
      {offers.length > 0 && (
        <ul
          aria-label={t("plugins.inDrive")}
          className="divide-border m-0 list-none divide-y p-0"
        >
          {offers.map((offer) => (
            <Offer key={offer.key} offer={offer} />
          ))}
        </ul>
      )}
    </>
  );
}

function Offer({ offer }: { offer: DriveEffect }) {
  const t = useWords();
  const why = useWhy();
  const dispatch = useAtomSet(effectActionAtom);
  const [removing, remove] = useAtom(removeOfferAtom);
  const name = offer.name || t("effects.unnamed");
  return (
    <li className="flex flex-col gap-1 py-3">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
        <Button
          label={t("plugins.add", { name })}
          size="sm"
          variant="secondary"
          onClick={() => dispatch({ _tag: "bring", theirs: offer })}
        />
        <StudioIconButton
          icon={<Trash2 className="h-4 w-4" />}
          isDisabled={removing.waiting}
          label={t("plugins.removeFromDrive", { name })}
          size="sm"
          variant="ghost"
          onClick={() => remove(offer.key)}
        />
      </div>
      {!removing.waiting && AsyncResult.isFailure(removing) && (
        <p role="alert" className="studio-setting__hint">
          {why(removing.cause)}
        </p>
      )}
    </li>
  );
}
