---
sidebar_position: 6
---

# Words

The apps speak English, French and Japanese, in short sentences that say what
happens. Docs is in English only.

## Write for the person

- Say what they can do, in the words that they'd use. "Send files", not "Submit
  upload".
- Start a key with a verb: "Add photos".
- When something fails, say what happened, then what to do.
- Don't blame, and don't joke when something is lost.
- Give a name the same word everywhere.

## Write it in three languages

- Write whole sentences, never pieces to glue together. The order of words
  differs between languages.
- Let the language decide the plural: `{count, plural, one {# file} other {#
  files}}`.
- French has a no-break space before `:`, `;`, `?` and `!`.
- Give dates and numbers to `Intl`, with the reader's language.
- Leave room. French is often a third longer than English.

The words of the shared parts are in `packages/design/src/i18n/studio-words.ts`.
Each app has its own in `src/i18n/messages.ts`. The compiler refuses a language
that misses a message, and the lint refuses words written straight into a
component.
