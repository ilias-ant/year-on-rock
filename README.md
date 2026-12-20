# Year on Rock

Like Spotify Wrapped, but for your climbing year: your year on rock, chalked onto stone, from your [theCrag](https://www.thecrag.com) logbook.

It reads your logbook through theCrag's supporter API, or from a CSV export you upload. It then builds a story of your year: days out, vertical metres, top crags, trips, how you ticked, your project of the year, hardest send, grade pyramid, unfinished business, rock DNA, rope crew, and a climbing personality. Every slide sits on its own rock (limestone, tufa, sandstone, granite, basalt, gritstone) with hand-chalked marks: tally counts, circled grades, chalky handprints, and climbing-tape labels. Play it full-screen as a story, browse it as a dashboard, or save the summary as a 1080×1920 image.

<p>
  <img src="docs/screenshots/slide-08-project.png" width="200" alt="Project of the year slide">
  <img src="docs/screenshots/slide-06-travel.png" width="200" alt="On the road slide">
  <img src="docs/screenshots/slide-15-personality.png" width="200" alt="Climbing personality slide">
  <img src="docs/screenshots/slide-16-summary.png" width="200" alt="Summary card">
</p>

![Dashboard](docs/screenshots/dashboard.png)

_Screenshots use the built-in demo logbook; every climber, crag and route in it is invented._

## Use it

Open the app and pick a data source:

- **Sync with theCrag**: paste your own [Logbook Read API key](https://www.thecrag.com/en/article/logbookreadapi) (a theCrag supporter feature). The app reads your logbook one page a second, only when you press Sync.
- **Upload a CSV export**: [export your logbook](https://www.thecrag.com/en/article/exportlogbook) from theCrag as CSV and choose the file. It's parsed in your browser and never uploaded.
- **Demo data**: an invented climber, if you just want to look around.

## Privacy

- Your logbook is kept in **your browser** (IndexedDB), never on the server. *Data → Clear data* removes it, along with any remembered key.
- Ascent comments and private notes are dropped as each page arrives, before anything is saved.
- Your API key goes from your browser to the app's one server route, which forwards it to theCrag for that single page and stores nothing. It's remembered on your device only if you tick *Remember on this device*.
- The server is a stateless pass-through to one fixed theCrag endpoint. It never logs keys, and error messages never echo theCrag's response.

## Run it locally

You need Node 24 or newer.

```bash
npm install
npm run dev               # http://localhost:5180
```

For a production-style run: `npm run build && npm start` (serves on http://127.0.0.1:5180).

## Deploy to Cloudflare

The app runs on Cloudflare Workers: the built site is served as static assets, and `server/worker.ts` handles `/api/*`. No database, KV or secrets are needed, and a personal deployment should fit comfortably in the free plan.

```bash
npx wrangler login        # once
npm run deploy            # build + wrangler deploy
```

`npm run preview:cf` runs the same Worker locally on http://localhost:8787. Configuration lives in `wrangler.jsonc`, and security headers (CSP and friends) in `public/_headers`.

## How it works

| Path | What lives there |
| --- | --- |
| `src/shared/normalize.ts` | theCrag API and CSV rows → one `Ascent` shape |
| `src/shared/grades.ts` | Grade → theCrag's universal difficulty score (French, Font, YDS, V, Ewbank), so grades compare across systems |
| `src/shared/yearReview.ts` | The year-in-review engine: pure function, ascents in, `YearReview` out |
| `src/web/slides.tsx` | Every story slide, as a 9:16 poster sized in container units |
| `src/shared/csv.ts` | theCrag CSV export → ascents, in the browser |
| `src/web/data/` | Browser storage (IndexedDB) and the sync / CSV / demo sources |
| `server/` | One Hono route, `GET /api/thecrag/ascents?page=`: a stateless pass-through to theCrag, run by Node locally or by Cloudflare Workers |

The slides are sized in container query units, so the same component renders as a dashboard tile, a full-screen story, and a 1080×1920 image. That is deliberate: they are the storyboard for the planned **video** version, which can render the same React components frame by frame (for example with Remotion).

### Highlights and how they're decided

- **Project of the year**: the route you sent this year that took the most sessions, counting work from earlier years. A send after an earlier send is a repeat, not a project.
- **Unfinished business**: the route you worked most this year without ever sending it.
- **Hardest send**: the hardest clean ascent in the discipline you logged most, so a boulder grade is never compared with a sport grade.
- **Trips**: runs of climbing days at least 150 km from your most-visited crag.
- **Personality**: the strongest of a handful of archetypes (The Projector, The Onsight Hunter, The Globetrotter, The Metre Machine, The Local Legend, The Boulder Gremlin, The Gear Wizard, The Weekend Warrior), with the evidence shown on the slide.

## Develop

```bash
npm test                          # unit tests (Vitest)
npm run check                     # TypeScript
node scripts/screenshot.mjs       # screenshots of a running app into ./screenshots
```

## Credits and licence

Grade score ladders and some parsing rules are adapted from [crag-stats](https://github.com/Luen/crag-stats) (AGPL-3.0), so this project is AGPL-3.0 too. Climbing data comes from your own theCrag logbook. This project isn't affiliated with theCrag.
