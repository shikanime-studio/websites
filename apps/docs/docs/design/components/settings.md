---
sidebar_position: 15
---

# Settings

Every app has the same settings page. It begins with the theme and the language,
goes on with the groups of the app, and ends with what is legal.

```example
StudioSetting
```

## When to use it

- `StudioSettings` once, at `/settings`. An app that people sign in to takes
  `AppSettings` of [`packages/app`](../../../../../packages/app/README.md) instead.
- `StudioSettingsGroup` for the settings of one subject, and `StudioSetting` for
  each.
- `StudioSettingsPanel` in place of the page, in an app with nothing else to set,
  such as Links. It opens from its key in the header.

## Options

### `StudioSettings`

```props
StudioSettings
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
- The theme and the language count in every app, so never add a second switch
  for them.
- A setting takes effect at once. There is no button to save.
