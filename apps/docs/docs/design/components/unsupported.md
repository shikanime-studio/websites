---
sidebar_position: 18
---

# Doesn't work here

One warning sign for what this browser or this device can't do. It has the same
yellow triangle and the same words in every app.

```example
StudioUnsupported tall
```

## When to use it

- `StudioUnsupported` stands right after a greyed key or field.
- `StudioUnsupportedNotice` has all its words in sight. It stands on top of a
  page of which a part doesn't work, or under what shows less than it should.
- Use the notice once in a view. Everything else that lacks the same thing, such
  as a small panel, gets the sign.
- Not for a permission that was refused, a lost connection or a failure. Those
  change without another browser. See
  [Empty and failed](../patterns/empty-and-failed.md).

## What it says

1. **What** doesn't work, as a sentence: "Photos can't be exported."
2. **Why**, and what **helps**, in `help`: "This browser has no WebGPU. Use
   Chrome." Name a way that works on the same device first.
3. Optional: a link to the list of what works, where the app has one.

## Options of the sign

```props
StudioUnsupported
```

## Options of the notice

```props
StudioUnsupportedNotice
```

## Good to know

- Test for the feature itself, never for the name of the browser.
- Test before the press. A key that is pressed and then says no is too late.
- Give it an `id`, and give the greyed key the same in `aria-describedby`. A
  screen reader then says the reason with the key. Astryx's fields take the
  reason in `disabledMessage` instead.
- The sign opens with a tap, a click or the keyboard. A mouse over it already
  shows what doesn't work.
- For an option in a list, which has no room for the sign, give the option a
  `WarningIcon` and put the reason in its description.
