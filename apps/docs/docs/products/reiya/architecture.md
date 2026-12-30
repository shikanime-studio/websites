---
sidebar_position: 1
sidebar_label: Architecture
---

# Reiya architecture

One Worker serves the pages and an API that only reads.

```mermaid
flowchart LR
  B[Browser] -->|Effect RPC| W[Worker: reiya]
  W --> D1[(D1: reiya)]
  W -->|sign-in| ACC[Accounts]
```

## A card for everything

Merch, artists, characters and events are all shown as a card. The server turns
each kind of row into the same `CardData`, so one grid, one search and one
window serve them all.

The window shows a price only when the row has one that names its currency. It
keeps that currency, written the way of the reader's language. Nothing is
converted.

```mermaid
sequenceDiagram
  participant P as Page
  participant A as Atom
  participant W as Worker
  participant D as D1
  P->>A: show the merch
  A->>W: getMerchs
  W->>D: items with their makers
  W-->>A: cards
  A-->>P: cards, or one message that it failed
```

The categories are read before the page is sent. The cards are loaded by the
browser, with a loading state in their place. They are kept for five minutes
after their page is left, so coming back shows them at once.

## The data

```mermaid
erDiagram
  maker ||--o{ item : makes
  item }o--o{ license : "is from"
  event }o--o{ maker : "has booths of"
  user }o--o{ maker : follows
  user }o--o{ license : follows
  user }o--o{ character : follows
  user ||--o{ vote : casts
  item ||--o{ vote : receives
  user ||--o{ notification : receives
```

An event has a name for addresses (`slug`), the days it is open, a time zone and
a point on the map. The merch of a convention is what the makers with a booth
there make.

The tables for follows, votes and notifications exist, but no request reads or
writes them yet. `category` stands alone. A drawing of the model is in
`apps/reiya/docs/data-model.excalidraw`.

## Found by search engines

The front page, Explore and the page of each convention may be shown by search
engines, and `/sitemap.xml` lists them. A convention also says its days and its
place in a form that they read as an event. The ratings on the cards are not
real yet, so they are never part of it. All other pages are hidden, the results
of a search too.

## Sign-in

Reiya keeps no password. Accounts says who someone is, and an account
with the same email is reused. Signing out ends Reiya's own session only.
