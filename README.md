<p align="center">
  <img src="docs/logo.png" alt="Year on Rock" width="360" />
</p>

<p align="center">
  <a href="./LICENSE"><img alt="License: AGPL-3.0" src="https://img.shields.io/github/license/ilias-ant/year-on-rock?color=f6d77a" /></a>
  <a href="https://github.com/ilias-ant/year-on-rock/tags"><img alt="Latest version" src="https://img.shields.io/github/v/tag/ilias-ant/year-on-rock?color=f6d77a&label=version" /></a>
  <a href="https://year-on-rock.dark-cherry-4abe.workers.dev"><img alt="Live on Cloudflare Workers" src="https://img.shields.io/badge/live-Cloudflare%20Workers-f38020?logo=cloudflare&logoColor=white" /></a>
</p>

<p align="center">
  <strong>Like Spotify Wrapped, but for your climbing year.</strong><br />
  Turn your <a href="https://www.thecrag.com">theCrag</a> or <a href="https://www.8a.nu">8a.nu</a> logbook into a story, chalked onto stone, that you can share.
</p>

<p align="center">
  <a href="https://year-on-rock.dark-cherry-4abe.workers.dev"><strong>Try it →</strong></a><br />
  <em>Free, no sign-up. Your logbook never leaves your browser.</em>
</p>

![The dashboard, then five story cards: days on rock, the year in chalk, project of the year, climbing personality, and the summary](docs/screenshots/overview.webp)

<sub>Screenshots use the built-in demo logbook: every climber, crag, and route in it is made up.</sub>

## What you get

Up to sixteen cards, each on its own rock (limestone, tufa, sandstone, granite, basalt, gritstone), marked in chalk:

- **The numbers:** days out as tally marks, vertical metres in El Capitans, and a calendar of every day on rock.
- **The climbs:** your hardest send, your project of the year, unfinished business, and a grade pyramid that counts each route once, in its best style.
- **The habits:** home crags, rope crew, style mix, how you ticked, and your rock DNA (or your classics, when your logbook has no rock types).
- **The verdict:** a climbing personality, such as The Projector, The Onsight Hunter, or The Metre Machine, with the evidence behind it.

Play them as a full-screen story, browse them as a dashboard, or save any card as a 1080×1920 image, ready for an Instagram story. On phones, saving opens the share sheet, so the card goes to Photos or straight to Instagram. Every year in your logbook gets its own review, and a card only appears when your logbook has something to say on it.

Grades stay in the system you logged them in: French for routes, Font for boulders, and so on. They are ranked on theCrag's universal grade scale, so a 6B boulder and a 7a route land in the right order.

## Bring your logbook

| Option   | How                                                                                                                                                                                                                                |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **CSV**  | Export your logbook from [theCrag](https://www.thecrag.com/en/article/exportlogbook) or [8a.nu](https://www.8a.nu/faq) and choose the file. The format is detected, parsed in your browser, and never uploaded. Notes are skipped. |
| **Sync** | Paste your [Logbook Read API key](https://www.thecrag.com/en/article/logbookreadapi) (a theCrag supporter feature). Pages are read one a second.                                                                                   |
| **Demo** | A made-up climber's year, to look around.                                                                                                                                                                                          |

## Privacy

- Your logbook lives in **your browser** (IndexedDB). _Data → Clear data_ removes it, and any remembered key.
- Notes and comments are dropped as each page arrives, before anything is saved.
- The server is a stateless pass-through to one fixed theCrag endpoint. It stores and logs nothing, is rate-limited, and never echoes theCrag's responses.
- Your key is remembered on your device only if you tick _Remember on this device_.

## Run it

Node 24 or newer.

```bash
npm install
npm run dev        # http://localhost:5180
npm run coverage   # 169 tests, 100% coverage
npm run deploy     # build, then deploy to Cloudflare Workers
```

`npm run build && npm start` serves a production build locally. The Worker needs no database, KV, or secrets: see `wrangler.jsonc`, and `public/_headers` for the CSP.

## Credits

Year on Rock is [AGPL-3.0](LICENSE). The landing photo is an adaptation of [“Reach”](https://www.flickr.com/photos/sfpitman/2410899837/) by S. F. Pitman, under [CC BY-NC-SA 2.0](https://creativecommons.org/licenses/by-nc-sa/2.0/). Not affiliated with theCrag.
