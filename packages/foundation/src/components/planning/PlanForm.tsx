import type { Cause } from "effect";
import type { Common } from "../../failure";
import type { PlanningFailure } from "../../planning/words";
import type { PlanSortieProps } from "./PlanSortie";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { usePlanForm } from "../../planning/use-plan-form";
import { usePlanningWords } from "../../planning/words";

/** What the sortie is called, which is all it takes. */
export function PlanForm({
  why,
  ...sortie
}: Omit<PlanSortieProps, "app"> & {
  why: (cause: Cause.Cause<PlanningFailure | Common>) => string;
}) {
  const t = usePlanningWords();
  const { title, setTitle, needsTitle, isPlanning, failed, submit } =
    usePlanForm(sortie);
  const status = needsTitle && {
    status: { type: "error" as const, message: t("planning.noName") },
  };
  return (
    <form className="flex flex-col gap-4" onSubmit={submit}>
      <TextInput
        label={t("planning.name")}
        onChange={setTitle}
        placeholder={t("planning.nameHint")}
        {...status}
        value={title}
      />
      {failed && <Text role="alert">{why(failed)}</Text>}
      <Button
        isLoading={isPlanning}
        label={t("planning.make")}
        type="submit"
        variant="primary"
        width="100%"
      />
    </form>
  );
}
