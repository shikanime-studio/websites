---
position: 18
---

# Off

What can't be used now stays in its place, greyed, with a warning sign and a
short label that says why. The label opens what is missing and what helps.

```example
StudioOff tall
```

## When to use it

- For what lacks something: a feature of the browser, the internet, a connection
  to a drive, a plugin that is switched off.
- For a single key or field, give it a function: `StudioOff` hands over what
  greys the key and describes it.
- For many things that lack the same, such as all sliders of a panel, put them in
  one `StudioOff`. One label is enough for all.

## In an app

An app doesn't use `StudioOff` itself. It lists once what its tools can need,
with `needing` of [`packages/foundation`](../../../../../packages/foundation/README.md), and a
tool names its need. The greyed look, the label and the line behind [the warning
sign](./attention.md) all follow from that.

What only waits to be set up is not wrong, so the header says nothing of it: it
is a `StudioOff` with a `link`, such as `NotSetUp` in Fade.

## What it says

1. **`label`**: why, in two or three words: "Not in this browser".
2. **`what`** doesn't work, as a sentence: "Photos can't be exported."
3. **`help`**: why, and what helps. Name a way that works on the same device
   first.
4. **`link`**, if it is put right elsewhere, such as in the settings. It stands
   beside the label, one press away. Don't put a button for it in each tool.

## Options

```props
StudioOff
```

## Good to know

- What is in it stays when the reason comes or goes, with what was typed there.
- Test for the feature itself, never for the name of the browser.
- Test before the press. A key that is pressed and then says no is too late.
- The label opens with a tap, a click or the keyboard.
- For an option in a list, which has no room for a label, give the option a
  `WarningIcon` and put the reason in its description.
