# Hikari design notes

Hikari wears the studio's look. Colours, type, corners and page parts all come
from `@shikanime-studio/design`, and its README holds the rules. This file only
says what is Hikari's own.

## What is Hikari's own

- **The viewfinder** (`src/components/Viewfinder.tsx`) stands wherever a photo
  will be: on the front page, in the example of a shared link, and on top of a
  commission's card.
- **The five steps** of a commission, from requested to delivered. A step that
  is done is ink, the one under way is orange, the rest are lines
  (`stepState` in `src/lib/status.ts`). The step is also written out.
- **The badges** are grey until a shoot is planned, orange while it is under
  way, and green once the photos are delivered.
- **The mark**, 光, on the signal orange.

## Rules

- Astryx owns the components: buttons, cards, fields, badges, banners, empty
  states. Hikari never styles their inside.
- `global.css` keeps only what no other app needs, in `@layer components`, so
  Tailwind utilities can still override it.
- Every icon that stands alone is an `IconButton` with a `label`.
- Text comes from `src/i18n/messages.ts`, in English, French and Japanese.
- Light or dark follows the system.
