---
sidebar_position: 17
sidebar_label: Links
---

# Links

Links holds one page of links for each person of the studio, to put in a profile
elsewhere.

| Address                                                                                 | What it is                    |
| --------------------------------------------------------------------------------------- | ----------------------------- |
| [/shikanime](https://links.shikanime.studio/shikanime)                                  | Instagram, MyAnimeList, X     |
| [/william.phetsinorath](https://links.shikanime.studio/william.phetsinorath)            | LinkedIn, GitHub, blog        |
| `/`                                                                                     | goes to shikanime.studio      |

Press the face on a page, and it smiles.

## Language and theme

Links is in English, French and Japanese. It starts in the language your browser
asks for. Change it in
**Settings**, the key with the two sliders in the header, where the theme is
too: the other apps follow. Each language has
its own address, as `/fr/shikanime`. A motto stays as its author wrote it.

## Change a page

The links are in the page itself:
`src/pages/[...language]/<name>/index.astro`. For a new person, copy one of
those folders, and add the page to the list in `src/pages/404.astro`.

The site measures how it is used with Mixpanel, including recordings of
sessions.

Next: [how it is built](./architecture) and [how to work on it](./technical).
