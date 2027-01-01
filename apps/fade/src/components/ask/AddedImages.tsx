import type { Cause } from "effect";
import type { AddingImages } from "../../hooks/ask/useAddingImages";
import type { Say } from "../../i18n/messages";
import type { NotAPicture } from "../../lib/ask/added-pictures";
import type { TooManyPictures } from "../../lib/ask/adding-atoms";
import { Text } from "@astryxdesign/core/Text";
import { Thumbnail } from "@astryxdesign/core/Thumbnail";
import { Cause as Causes, Match, Option } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { addressOf } from "../../lib/ask/added-pictures";

type Problem = NotAPicture | TooManyPictures;

const problemIn = (cause: Cause.Cause<Problem>, t: Say): string =>
  Option.match(Causes.findErrorOption(cause), {
    onNone: () => t("ask.notAnImage"),
    onSome: Match.typeTags<Problem, string>()({
      NotAPicture: () => t("ask.notAnImage"),
      TooManyPictures: ({ most }) => t("ask.tooManyImages", { count: most }),
    }),
  });

/** What goes along with the next ask, and what could not be added. */
export function AddedImages({
  images: { added, adding, remove },
}: {
  images: AddingImages;
}) {
  const t = useWords();
  const problem =
    AsyncResult.isFailure(adding) && !adding.waiting
      ? problemIn(adding.cause, t)
      : undefined;
  return (
    <>
      {added.length > 0 && (
        <ul
          aria-label={t("ask.images")}
          className="m-0 flex list-none flex-wrap gap-2 p-0 pb-2"
        >
          {added.map(({ id, name, picture }) => (
            <li key={id}>
              <Thumbnail
                label={name}
                onRemove={() => remove(id)}
                showRemoveOn="always"
                src={addressOf(picture)}
              />
            </li>
          ))}
        </ul>
      )}
      {problem !== undefined && (
        <div className="pb-2" role="alert">
          <Text type="supporting">{problem}</Text>
        </div>
      )}
    </>
  );
}
