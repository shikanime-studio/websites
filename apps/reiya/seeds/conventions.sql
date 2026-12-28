-- The conventions Reiya knows, soonest first. Each names the page of its
-- organizer that gives its days and place, all read on 2026-12-27.
--
-- Running it again corrects what is there. The slug is the address, and other
-- apps keep it: never change the one of a convention that is online.
INSERT INTO events (
    slug,
    name,
    description,
    image_url,
    location,
    timezone,
    location_lat,
    location_lng,
    starts_at,
    ends_at,
    event_type,
    website_url,
    created_at,
    updated_at
) VALUES
-- Source: https://www.comiket.co.jp/info-a/TAFO/C108TAFO/index.html
(
    'comic-market-109',
    'Comic Market 109',
    'The largest fair of self-published works, held twice a year.',
    '',
    'Tokyo Big Sight, Tokyo, Japan',
    'Asia/Tokyo',
    35.63,
    139.793,
    '2026-12-29',
    '2026-12-31',
    'Japan',
    'https://www.comiket.co.jp/',
    unixepoch(),
    unixepoch()
),
-- Source: https://anime-japan.jp/about/ (the days open to the public)
(
    'animejapan-2027',
    'AnimeJapan 2027',
    'New anime from its studios, in Osaka for the first time.',
    '',
    'Intex Osaka, Osaka, Japan',
    'Asia/Tokyo',
    34.6377,
    135.4203,
    '2027-03-27',
    '2027-03-28',
    'Japan',
    'https://www.anime-japan.jp/en/',
    unixepoch(),
    unixepoch()
),
-- Source: https://www.mcmcomiccon.com/london/en-us/home.html
(
    'mcm-london-may-2027',
    'MCM Comic Con London, May 2027',
    'Comics, games, anime and cosplay.',
    '',
    'ExCeL London, London, United Kingdom',
    'Europe/London',
    51.5085,
    0.0295,
    '2027-05-28',
    '2027-05-30',
    'Europe',
    'https://www.mcmcomiccon.com/london/',
    unixepoch(),
    unixepoch()
),
-- Source: https://www.anime-expo.org/2026/07/10/anime-expo-2026-wraps-its-35th-edition-with-attendees-from-over-65-countries-and-over-1400-hours-of-programming/ -- noqa: LT05
(
    'anime-expo-2027',
    'Anime Expo 2027',
    'Anime and manga over four days in Los Angeles.',
    '',
    'Los Angeles Convention Center, Los Angeles, USA',
    'America/Los_Angeles',
    34.0403,
    -118.2696,
    '2027-07-02',
    '2027-07-05',
    'USA',
    'https://www.anime-expo.org/',
    unixepoch(),
    unixepoch()
),
-- Source: https://paris.japan-expo.com/en
(
    'japan-expo-paris-2027',
    'Japan Expo Paris 2027',
    'Manga, anime, music and crafts from Japan.',
    '',
    'Paris-Nord Villepinte, France',
    'Europe/Paris',
    48.9717,
    2.5163,
    '2027-07-08',
    '2027-07-11',
    'Europe',
    'https://paris.japan-expo.com/',
    unixepoch(),
    unixepoch()
),
-- Source: https://dokomi.de/en/event/when-and-where
(
    'dokomi-2027',
    'DoKomi 2027',
    'Anime, manga and cosplay in Düsseldorf.',
    '',
    'Messe Düsseldorf, Düsseldorf, Germany',
    'Europe/Berlin',
    51.261,
    6.743,
    '2027-07-09',
    '2027-07-11',
    'Europe',
    'https://www.dokomi.de/',
    unixepoch(),
    unixepoch()
)
ON CONFLICT (slug) DO UPDATE SET
    name = excluded.name,
    description = excluded.description,
    location = excluded.location,
    timezone = excluded.timezone,
    location_lat = excluded.location_lat,
    location_lng = excluded.location_lng,
    starts_at = excluded.starts_at,
    ends_at = excluded.ends_at,
    event_type = excluded.event_type,
    website_url = excluded.website_url,
    updated_at = excluded.updated_at;
