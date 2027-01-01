import type { Tried } from "../../lib/plugins/tried";
import { useAtomValue } from "@effect/atom-react";
import { Cause } from "effect";
import { getOrElse, isFailure } from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { PAGE_POLICY } from "../../lib/config";
import { whyPlain } from "../../lib/photos/draw-reason";
import { samplePhoto } from "../../lib/plugins/sample-photo";
import {
  triedAtom,
  triedOnAtom,
  untriedAtom,
} from "../../lib/plugins/tried-atoms";
import { PluginPicture } from "./PluginPicture";

interface TriedPictureProps {
  tried: Tried;
  name: string;
}

/** The open photo without a module and with it, and a line to move between. */
export function TriedPicture({ tried, name }: TriedPictureProps) {
  const t = useWords();
  const [split, setSplit] = useState(0.5);
  const before = useAtomValue(untriedAtom(PAGE_POLICY.edge.page));
  const after = useAtomValue(triedAtom(tried));
  const isSample = useAtomValue(triedOnAtom) === samplePhoto;
  const failed = [before, after].find(isFailure);
  const photo = getOrElse(before, () => null);
  const ratio = photo ? `${photo.width} / ${photo.height}` : "4 / 3";
  return (
    <figure className="m-0 flex min-w-0 flex-col gap-2">
      <div
        aria-busy={!failed && after._tag === "Initial"}
        className="bg-muted relative mx-auto max-h-[62svh] w-full overflow-hidden"
        style={{
          aspectRatio: ratio,
          maxWidth: `calc(62svh * ${ratio})`,
        }}
      >
        {!failed && (
          <PluginPicture
            before={photo}
            after={getOrElse(after, () => null)}
            isWaiting
            name={name}
            split={split}
            onSplit={setSplit}
          />
        )}
      </div>
      {failed ? (
        <figcaption role="status">
          {t(...whyPlain(Cause.squash(failed.cause)))}
        </figcaption>
      ) : (
        <figcaption className="studio-setting__hint flex justify-between gap-3">
          <span>{t("plugins.before")}</span>
          <span className="text-center">
            {t(isSample ? "plugins.tryingSample" : "plugins.trying")}
          </span>
          <span>{t("plugins.after")}</span>
        </figcaption>
      )}
    </figure>
  );
}
