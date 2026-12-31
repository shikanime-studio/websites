---
position: 6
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

## Words for the assistant

People meet an **assistant**, and they **ask** it. Both words are kept for that,
in the apps, their guides and their news.

| Write                         | Not                             |
| ----------------------------- | ------------------------------- |
| "Assistant"                   | "AI", "AI model"                |
| "Request files"               | "Ask for files"                 |
| "Allow Fade to keep files"    | "Fade asks to keep files"       |
| "Zoé can send you a new link" | "Ask Zoé for a new link"        |

- That it is an AI is how it is made, so only the legal pages say it, and what
  is of AI itself, such as a kind of merch or the title of a job.
- "Model" stays where someone chooses one.
- In French, the verb "demander" is kept in the same way. "Une demande" is a
  request, and may stand anywhere. In Japanese it is「頼む」, and a request is
  「依頼」.

`catalogFaults` finds these words in the messages, the news and the plans. A
message is about the assistant when its text or its key names it. For others, an
app gives `ofAssistant`, which finds their keys. Guides have no such check.

## Write it in every language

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
