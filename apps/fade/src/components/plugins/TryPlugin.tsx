import type { ListedPlugin } from "@shikanime-studio/effects/listed";
import { Link } from "@astryxdesign/core/Link";
import { useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { Cause } from "effect";
import { getOrElse, isFailure } from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { whyPlain } from "../../lib/photos/draw-reason";
import { aboutIn } from "../../lib/plugins/marketplace";
import { samplePhoto } from "../../lib/plugins/sample-photo";
import {
  PageEdge,
  triedAtom,
  triedOnAtom,
  untriedAtom,
} from "../../lib/plugins/tried-atoms";
import { AddPlugin } from "./AddPlugin";
import { PluginPicture } from "./PluginPicture";
import { TrySliders } from "./TrySliders";

const Listed =
  "https://github.com/shikanime-studio/websites/tree/main/packages/effects/listed";

/** A plugin of the marketplace, to try on the open photo before it is added. */
export function TryPlugin({ listed }: { listed: ListedPlugin }) {
  const t = useWords();
  const { id, name, author } = listed;
  const isPreset = listed._tag === "preset";
  return (
    <article
      aria-label={name}
      className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_18rem]"
    >
      <TriedPicture listed={listed} />
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="m-0 text-2xl font-medium">{name}</h2>
            <span className="studio-label">
              {t(isPreset ? "plugins.isPreset" : "plugins.isEffect")}
            </span>
          </div>
          <p className="m-0">{aboutIn(listed, useLanguage())}</p>
          <p className="studio-setting__hint">{t("plugins.by", { author })}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <AddPlugin isMain listed={listed} />
        </div>
        <TrySliders listed={listed} />
        <section className="border-border flex flex-col gap-1 border p-3">
          <h3 className="studio-label m-0">{t("plugins.reach")}</h3>
          <p className="m-0 text-sm">
            {t(isPreset ? "plugins.reachPreset" : "plugins.reachEffect")}
          </p>
          <p className="studio-setting__hint">{t("plugins.reachNot")}</p>
        </section>
        <Link hasUnderline href={`${Listed}/${id}`} size="sm">
          {t(isPreset ? "plugins.settings" : "plugins.code")}
        </Link>
      </div>
    </article>
  );
}

function TriedPicture({ listed }: { listed: ListedPlugin }) {
  const t = useWords();
  const [split, setSplit] = useState(0.5);
  const before = useAtomValue(untriedAtom(PageEdge));
  const after = useAtomValue(triedAtom(listed));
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
            name={listed.name}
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
