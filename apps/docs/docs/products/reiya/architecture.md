---
position: 1
label: Architecture
---

# Reiya architecture

One Worker serves the pages and an API. Artists write their own merch with it,
and everything else is only read.

```mermaid
flowchart LR
  B[Browser] -->|Effect RPC| W[Worker: reiya]
  W --> D1[(D1: reiya)]
  W -->|sign-in| ACC[Accounts]
  WD[Wikidata] -->|what changed, every hour| W
```

## A card for everything

Merch, artists, characters and events are all shown as a card. The server turns
each kind of row into the same `CardData`, so one grid and one search serve them
all. An item, an artist and a convention open a page of their own. A character
opens in a window over the page.

A card of merch also names its category, its series and the conventions ahead
where its maker has a booth. Explore narrows the merch by these in the browser,
and keeps the choice in the address as ids. An id that is gone is ignored.

There is no filter by price, as prices are in several currencies.

A price is shown only when the row has one that names its currency. It keeps
that currency, written the way of the reader's language. Nothing is converted.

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

## Merch of artists

Who is signed in can be one artist, `maker.user_id`, and adds their own items.
An item is public at once. Reiya takes no money: an item has the address of the
page where it is sold.

- **Pictures.** The browser draws a picture anew as a small JPEG, which also
  leaves out where it was taken. It is kept in `item_picture` of the same
  database, in Base64, so Reiya needs no bucket and nothing can bill. All of them
  together have a limit, and so has each person: see `merchPolicy` in
  `src/lib/policy.ts`. One that no item took is erased after a day.
- **Conventions.** An artist chooses where they have a booth, and all that they
  make is shown there. An item has no conventions of its own.
- **Reports.** Who is signed in can report an item once, and change what they
  said. An admin reads it at `/reports`, and keeps the item or takes it down,
  which sets `item.hidden_since`. Nobody but its artist then sees it, and its
  pictures are no longer answered. A copy in a browser lasts a day at most.

## Sources

Series and characters come from [Wikidata](https://www.wikidata.org/), whose data
is [CC0](https://www.wikidata.org/wiki/Wikidata:Licensing): anyone may use it for
anything. A source is read as a stream of what changed since the last time.

```mermaid
sequenceDiagram
  participant W as Worker
  participant S as Source
  participant D as D1
  loop every hour, one page
    W->>S: what changed after this cursor?
    S-->>W: a page, and the next cursor
    W->>D: what Reiya has of these
    W->>D: the changes and the cursor, all or none
  end
```

- **Goes on where it was.** A page is kept together with its cursor. When a
  source is away, the next hour starts from the last page that was kept.
- **Corrections stay.** `source_entry.content` holds what the source said. A
  value that is no longer the same was changed by someone, and is left alone.
  What someone deleted is not brought back.
- **Origin.** Each character shows its source and license. `source_run` says how
  each reading went, for three months.
- **Slow at first.** One page of 200 an hour. All of Wikidata's series and
  characters take about eight days, and then only changes come.
  Series and characters take turns, so both arrive from the first hours. A
  character that comes before its series is put in it later.
- **Light on the database.** All our apps may share what a free Cloudflare
  account gives: 5 million rows read and 100,000 written a day. With 38,000
  things kept, a page reads some 31,000 rows and writes some 1,500.
- **Found by words.** `character_name` and `series_name` are full-text tables
  that triggers keep up to date, so a search reads what it finds. Drizzle does
  not know them: a migration that makes `character` or `series` anew has to make
  their triggers again.
- **Not told.** Wikidata does not say what it deleted, so that stays in Reiya.
- **No pictures.** Those on Wikidata each have a license of their own. A card
  without a picture shows its name.

## The data

```mermaid
erDiagram
  maker ||--o{ item : makes
  item }o--o{ series : "is from"
  character }o--o{ series : "is in"
  source ||--o{ source_entry : "said"
  source ||--o{ source_run : "was read"
  source_entry }o--o| series : "is kept as"
  source_entry }o--o| character : "is kept as"
  event }o--o{ maker : "has booths of"
  user |o--o| maker : "is, as an artist"
  item ||--o{ item_picture : shows
  item ||--o{ item_report : "is reported in"
  user }o--o{ maker : follows
  user }o--o{ series : follows
  user }o--o{ character : follows
  user ||--o{ vote : casts
  item ||--o{ vote : receives
  category ||--o{ item : sorts
```

An event has a name for addresses (`slug`), the days it is open, a time zone and
a point on the map. The merch of a convention is what the makers with a booth
there make.

The tables for follows and votes exist, but no request reads or writes them yet.
A drawing of the model is in
`apps/reiya/docs/data-model.excalidraw`.

## Found by search engines

The front page, Explore and the pages of conventions, items and artists may be
shown by search engines, and `/sitemap.xml` lists them. A
convention also says its days and its place in a form that they read as an event.
It never claims a rating, as Reiya has none. All other pages are hidden, the results
of a search too.

## Sign-in

Reiya keeps no password. Accounts says who someone is, and an account
with the same email is reused. Signing out also
[signs out of every other app](../accounts/architecture.md#signing-out).

A convention shows the sorties there of who is signed in, once they allowed Reiya
in Accounts. The server asks Sorties each time, and keeps none. The page opens
when Sorties does not answer. See [what a sortie is
about](../sorties/architecture.md#what-a-sortie-is-about).
