---
position: 6
---

# Add a component

At the end, a part of your app is in `packages/design`, all apps can use it, and
it has a page here.

## Before you begin

- A second app needs the part, and neither Astryx nor `packages/design` has it.
- It holds no words, data or calls of your app. Those come in as options.

## Move it

1. Put it in `packages/design/src/components`, in the folder of its subject,
   with a name that begins with `Studio`.

2. Replace its Tailwind classes with a class of its own in
   `packages/design/src/parts.css`. Tailwind doesn't read this package.

3. Write a comment above the component, and above each option that its name
   doesn't explain. They become the table of options on its page.

4. If it has words, add them in three languages to `src/i18n/studio-words.ts`.

5. Export it from `src/index.ts`.

6. Write a test beside it that states what always holds, and checks it over
   generated values.

7. Use it in the apps that had their own, and delete theirs.

## Document it

1. Add an example in `apps/docs/src/components/examples`, in a file with the
   name of the component. It's a component without options, exported as the
   default.

2. Add a page in `apps/docs/docs/design/components`, and a line in its
   `index.md`.

3. Show the example and the options with two pieces of code:

   ````md
   ```example
   StudioPanel
   ```

   ```props
   StudioPanel
   ```
   ````

   Write `phone` after the name for a part that fills a phone, or `tall` for one
   that opens a menu.

4. Say when to use it, and what to use instead.

5. Run `pnpm test` and `pnpm build` in `apps/docs`. They fail when a component
   has no page, or a page names one that isn't there.

## What's next

- [Write documentation](../contributing/documentation.md)
- [The rules for
  components](https://github.com/shikanime-studio/websites/blob/main/.agents/skills/add-component/SKILL.md)
