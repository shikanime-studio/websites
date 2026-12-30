import { Fragment } from "react";

/** A comment of the code, where names stand between backticks. */
export function CommentText({ text }: { text: string }) {
  return text.split("`").map((part, index) =>
    index % 2 === 1 ? (
      // The parts of a comment never change places.
      // eslint-disable-next-line react/no-array-index-key
      <code key={index}>{part}</code>
    ) : (
      // eslint-disable-next-line react/no-array-index-key
      <Fragment key={index}>{part}</Fragment>
    ),
  );
}
