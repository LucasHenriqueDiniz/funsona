---
tags: [fetch, 2026-12-27-brand-images]
source: https://developers.giphy.com/docs/api/
fetched: 2026-12-27
kind: vendor
---

# GIPHY: official channels, and what its pages allow

> Fetched 2026-12-27 · read to find out whether a quiz may play the GIFs that a studio published of its own film

## What it says

- [Developer docs](https://developers.giphy.com/docs/api/): "Do not proxy requests to GIPHY, either API calls or media URL loads", and
  "Do not cache API responses or media URLs or cache or store copies of GIPHY's media assets."
- `https://giphy.com/services/oembed?url=<page of a GIF>` answers for any site with the address of the picture and the name of the channel it
  belongs to. Used on 2026-12-27 to check who published each GIF below.
- Channels of the owners themselves: 20th Century Fox Home Entertainment (`foxhomeent`, with the two Percy Jackson films), `disneyplus`,
  `strangerthings`, `netflix`, `friends`, `pokemon`, `thehungergames`, `harrypotter`, `wizardingworld`, `hbomax`, `crunchyroll`, `straykids`.
- The pictures come with `access-control-allow-origin: *` and without a cookie (response headers, 2026-12-27).

## What it does not say

- The user terms, the API terms and the help page about embedding refuse an automated browser (HTTP 403), so they are **unread**. A
  [merge request of GitLab](https://gitlab.com/gitlab-com/www-gitlab-com/merge_requests/114463) from 2022 says the content there is
  "solely for personal and non-commercial purposes". That is somebody else's summary, and the reason why a quiz with a GIF never carries ads.
- Whether a studio that publishes a GIF there allows it in a quiz. It published it to be shared, which is not a licence.
