---
sidebar_position: 22
---

# Leaving

An arrow that points up and out, after the words of a button or a link that
leaves the app. A bubble says where it leads: "Opens Fade". There is no way back
from there in the app itself, so people know before they press.

```example
StudioLeavingButton
```

## When to use it

- For every address that isn't in the app: another app of the studio, or any
  other site.
- For a button, use `StudioLeavingButton`. When it does something first and then
  leaves, such as making a project, give it `to` instead of `href`.
- For a link in a text, use `StudioLeavingLink`.
- For a row or a card with a look of its own, put `StudioLeaving` last in it.

Don't use it for a page of the same app, for a download, or in the list of apps
in the header, which holds nothing else. A sign-in that comes back by itself has
none either.

## Options

`StudioLeavingButton` takes every option of Astryx's `Button`, but no icon after
its words. These are its own:

```props
StudioLeavingButton
```

```example
StudioLeavingLink
```

```props
StudioLeavingLink
```

```example
StudioLeaving
```

```props
StudioLeaving
```

## Good to know

- All three look at the address, and show no arrow for one of the app itself. So
  an address that may be either needs no condition.
- An app of the studio is called by its name, and any other site by its host. A
  link that opens a tab says so too.
- For who can't see the arrow, a button says where it leads in its description,
  and a link after its words.
- A button that is greyed says why in its bubble, in place of where it leads.
- [Setting rows](./settings.md) and links in Markdown have the arrow by
  themselves.
- The linter refuses a link to another site without it, and
  `testLeavingMarkers` of `@shikanime-studio/config/leaving-markers` looks for
  one in the pages of an app.
