import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Link } from "@astryxdesign/core/Link";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtom } from "@effect/atom-react";
import {
  StudioSetting,
  StudioSettingsRows,
} from "@shikanime-studio/design/settings";
import { OwnKey } from "@shikanime-studio/harness";
import { Schema } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { problemOf } from "../../lib/ask/key-problem";
import { addKeyAtom } from "../../lib/ask/own-key";
import { ModelChoice } from "./ModelChoice";

const isProvider = Schema.is(OwnKey.ProviderId);
const typed = OwnKey.ProviderId.literals.filter(
  (id) => !OwnKey.providers[id].hasSignIn,
);

/** Asks the provider about the key before it is kept. */
export function AddKey() {
  const t = useWords();
  const [provider, setProvider] = useState<OwnKey.ProviderId>("anthropic");
  const { name, keysAt, models } = OwnKey.providers[provider];
  const [chosen, setChosen] = useState<string>();
  const [key, setKey] = useState("");
  const [adding, add] = useAtom(addKeyAtom);
  const model = models.find(({ id }) => id === chosen)?.id ?? models[0].id;
  return (
    <form
      // Recordings of visits leave this out as a whole.
      className="mp-block flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!adding.waiting) add({ provider, model, key: key.trim() });
      }}
    >
      <StudioSettingsRows>
        <StudioSetting name={t("ask.provider")}>
          <SegmentedControl
            label={t("ask.provider")}
            onChange={(value) => {
              if (isProvider(value)) setProvider(value);
            }}
            value={provider}
          >
            {typed.map((id) => (
              <SegmentedControlItem
                key={id}
                label={OwnKey.providers[id].name}
                value={id}
              />
            ))}
          </SegmentedControl>
        </StudioSetting>
        <ModelChoice model={model} onChange={setChosen} provider={provider} />
        <StudioSetting
          below={
            <Link
              className="inline-flex min-h-10 items-center"
              href={keysAt}
              isExternalLink
              type="supporting"
            >
              {t("ask.getKey", { provider: name })}
            </Link>
          }
          hint={t("ask.keyHint")}
          name={t("ask.key")}
        >
          <TextInput
            isLabelHidden
            label={t("ask.key")}
            onChange={setKey}
            type="password"
            value={key}
          />
          <Button
            isDisabled={key.trim() === ""}
            isLoading={adding.waiting}
            label={t("ask.addKey")}
            size="sm"
            type="submit"
            variant="secondary"
          />
        </StudioSetting>
      </StudioSettingsRows>
      {!adding.waiting && AsyncResult.isFailure(adding) && (
        <Banner status="error" title={t(problemOf(adding.cause))} />
      )}
    </form>
  );
}
