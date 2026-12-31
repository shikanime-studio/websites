---
position: 15
---

# Settings

Every app has the same settings page: a list of sections, and one section open
beside it. On a phone the list comes first, and a section takes its place.

The list has the same two groups everywhere: **Every app**, with what counts in
all of them, and the app's own. An entry opens settings right there. A page that
is only read, such as the guide, belongs in [the header](./header.md).

```example
StudioSetting
```

## When to use it

- `StudioSettings` once, at `/settings`. An app that people sign in to takes
  `AppSettings` of
  [`packages/foundation`](../../../../../packages/foundation/README.md) instead.
- `StudioSettingsRows` around the settings of a section, and `StudioSetting` for
  each. `StudioSettingsGroup` gives several of them titles, with `level={3}`.
- `StudioSettingWay` for a row that leads to another page.
- `StudioSettingsPanel` in place of the page, in an app with nothing else to set,
  such as the studio site. It goes at the end of the header, and brings the theme
  and the language too.

## Options

### `StudioSettings`

```props
StudioSettings
```

### `StudioSettingsRows`

```props
StudioSettingsRows
```

### `StudioSettingWay`

```props
StudioSettingWay
```

### `StudioSettingsGroup`

```props
StudioSettingsGroup
```

### `StudioSetting`

```props
StudioSetting
```

### `StudioSettingsPanel`

```props
StudioSettingsPanel
```

## Good to know

- Import them from `@shikanime-studio/design/settings`.
- The theme and the language count in every app, and are behind the key of the
  settings in [the header](./header.md) of every page, so never add a second
  switch for them.
- The name is on the left, and what sets it is on the right, or under the name
  where there is no room.
- Give a setting a `hint` only for what its name can't say, such as what is
  sent. See [Words on the screen](../patterns/words.md).
- What needs the whole width, such as a warning, goes in `below`.
- What only developers read does not belong in the settings. It goes in these
  docs.
- A setting takes effect at once. There is no button to save.
