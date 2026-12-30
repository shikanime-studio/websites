import type { MessageKey } from "../../i18n/messages";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Link } from "@astryxdesign/core/Link";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtom } from "@effect/atom-react";
import { Model, OwnKey } from "@shikanime-studio/harness";
import { Cause, Option, Schema } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { addKeyAtom, NotKept } from "../../lib/ask/own-key";
import { ModelChoice } from "./ModelChoice";

const isProvider = Schema.is(OwnKey.ProviderId);

const problemOf = (cause: Cause.Cause<unknown>): MessageKey => {
  const failure = Option.getOrNull(Cause.findErrorOption(cause));
  if (failure instanceof NotKept) return "ask.key.notKept";
  if (Schema.isSchemaError(failure)) return "ask.key.wrong";
  if (!(failure instanceof Model.ModelFailed)) return "ask.key.broken";
  switch (failure.reason) {
    case "refused":
    case "unpaid":
    case "busy":
    case "away":
      return `ask.ended.${failure.reason}`;
    case "missing":
      return "ask.key.missing";
    default:
      return "ask.key.broken";
  }
};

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
      <SegmentedControl
        label={t("ask.provider")}
        layout="fill"
        onChange={(value) => {
          if (isProvider(value)) setProvider(value);
        }}
        value={provider}
      >
        {OwnKey.ProviderId.literals.map((id) => (
          <SegmentedControlItem
            key={id}
            label={OwnKey.providers[id].name}
            value={id}
          />
        ))}
      </SegmentedControl>
      <ModelChoice model={model} onChange={setChosen} provider={provider} />
      <TextInput
        description={t("ask.keyHint")}
        label={t("ask.key")}
        onChange={setKey}
        type="password"
        value={key}
        width="100%"
      />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          className="inline-flex min-h-10 items-center"
          href={keysAt}
          isExternalLink
          type="supporting"
        >
          {t("ask.getKey", { provider: name })}
        </Link>
        <Button
          isDisabled={key.trim() === ""}
          isLoading={adding.waiting}
          label={t("ask.addKey")}
          size="sm"
          type="submit"
          variant="secondary"
        />
      </div>
      {!adding.waiting && AsyncResult.isFailure(adding) && (
        <Banner status="error" title={t(problemOf(adding.cause))} />
      )}
    </form>
  );
}
