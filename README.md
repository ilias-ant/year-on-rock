<p align="center">
  <img src="docs/logo.png" alt="Year on Rock" width="360" />
</p>

<p align="center">
  <strong>Like Spotify Wrapped, but for your climbing year.</strong><br />
  Turn your <a href="https://www.thecrag.com">theCrag</a> or <a href="https://www.8a.nu">8a.nu</a> logbook into a story, chalked onto stone, that you can share.
</p>

<p align="center">
  <a href="https://year-on-rock.dark-cherry-4abe.workers.dev"><strong>Try it →</strong></a><br />
  <em>Free, no sign-up. Your logbook never leaves your browser.</em>
</p>

![The dashboard](docs/screenshots/dashboard.webp)

<p>
  <img src="docs/screenshots/slide-02-days.webp" width="152" alt="Days on rock, as tally marks">
  <img src="docs/screenshots/slide-04-calendar.webp" width="152" alt="The year as a calendar of chalk dots">
  <img src="docs/screenshots/slide-07-project.webp" width="152" alt="Project of the year">
  <img src="docs/screenshots/slide-15-personality.webp" width="152" alt="Climbing personality">
  <img src="docs/screenshots/slide-16-summary.webp" width="152" alt="The summary card">
</p>

<sub>Screenshots use the built-in demo logbook: every climber, crag, and route in it is made up.</sub>

## What you get

Up to sixteen cards, each on its own rock (limestone, tufa, sandstone, granite, basalt, gritstone), marked in chalk:

- **The numbers:** days out as tally marks, vertical metres in El Capitans, and a calendar of every day on rock.
- **The climbs:** your hardest send, your project of the year, unfinished business, and a grade pyramid.
- **The habits:** home crags, rope crew, style mix, how you ticked, and your rock DNA.
- **The verdict:** a climbing personality, such as The Projector, The Onsight Hunter, or The Metre Machine, with the evidence behind it.

Play them as a full-screen story, browse them as a dashboard, or save any card as a 1080×1920 image, ready for an Instagram story.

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
npm run coverage   # 146 tests, 100% coverage
npm run deploy     # build, then deploy to Cloudflare Workers
```

`npm run build && npm start` serves a production build locally. The Worker needs no database, KV, or secrets: see `wrangler.jsonc`, and `public/_headers` for the CSP.

## How it works

```
theCrag API ─┐
theCrag CSV ─┼─▶ normalize.ts ──▶ yearReview.ts ──▶ slides.tsx ──▶ story · dashboard · PNG
8a.nu CSV ───┘   eightA.ts        pure: ascents in,  9:16 posters in
                 one Ascent shape YearReview out     container units
                 notes dropped
```

| Path          | What lives there                                                                               |
| ------------- | ---------------------------------------------------------------------------------------------- |
| `src/shared/` | Parsing, grades on theCrag's universal scale (French, Font, YDS, V, Ewbank), the review engine |
| `src/web/`    | React app: slides, story player, dashboard, image export, browser storage                      |
| `server/`     | One Hono route, `GET /api/thecrag/ascents?page=`, run by Node locally or by Cloudflare Workers |

Because the slides are sized in container units, one component renders as a tile, a full-screen story, and an exported image. They double as the storyboard for a planned video version.

## Credits

Year on Rock is [AGPL-3.0](LICENSE). The landing photo is an adaptation of [“Reach”](https://www.flickr.com/photos/sfpitman/2410899837/) by S. F. Pitman, under [CC BY-NC-SA 2.0](https://creativecommons.org/licenses/by-nc-sa/2.0/). Not affiliated with theCrag.
