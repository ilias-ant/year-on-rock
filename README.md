# Climbing Wrapped

Your year on rock, chalked onto stone, from your [theCrag](https://www.thecrag.com) logbook.

It reads your logbook through theCrag's supporter API, or from a CSV export you upload. It then builds a story of your year: days out, vertical metres, top crags, trips, how you ticked, your project of the year, hardest send, grade pyramid, unfinished business, rock DNA, rope crew, and a climbing personality. Every slide sits on its own rock (limestone, tufa, sandstone, granite, basalt, gritstone) with hand-chalked marks: tally counts, circled grades, chalky handprints, and climbing-tape labels. Play it full-screen as a story, browse it as a dashboard, or save the summary as a 1080×1920 image.

<p>
  <img src="docs/screenshots/slide-08-project.png" width="200" alt="Project of the year slide">
  <img src="docs/screenshots/slide-06-travel.png" width="200" alt="On the road slide">
  <img src="docs/screenshots/slide-15-personality.png" width="200" alt="Climbing personality slide">
  <img src="docs/screenshots/slide-16-summary.png" width="200" alt="Summary card">
</p>

![Dashboard](docs/screenshots/dashboard.png)

_Screenshots use the built-in demo logbook; every climber, crag and route in it is invented._

## Run it

You need Node 24 or newer.

```bash
npm install
cp .env.example .env      # add THECRAG_API_KEY if you're a supporter
npm run dev               # http://localhost:5180
```

For a production-style run: `npm run build && npm start` (serves on http://127.0.0.1:5180).

Then choose a data source on the first screen:

- **Sync with theCrag**: needs a [Logbook Read API key](https://www.thecrag.com/en/article/logbookreadapi) in `.env`. The app fetches your logbook only when you press Sync (one page a second), never on a schedule.
- **Upload a CSV export**: export your logbook from your theCrag profile and upload the file.
- **Demo data**: an invented climber, if you just want to look around.

## Privacy

- Your logbook is cached in `data/logbook.json` on your machine (gitignored). Ascent comments and private notes are never read or stored.
- The API key stays on the server and is never sent to the browser or written to logs.
- The server listens on `127.0.0.1` by default. It has no login, so keep it local unless you put your own auth in front.

## How it works

| Path | What lives there |
| --- | --- |
| `src/shared/normalize.ts` | theCrag API and CSV rows → one `Ascent` shape |
| `src/shared/grades.ts` | Grade → theCrag's universal difficulty score (French, Font, YDS, V, Ewbank), so grades compare across systems |
| `src/shared/wrapped.ts` | The year-in-review engine: pure function, ascents in, `Wrapped` out |
| `src/web/slides.tsx` | Every story slide, as a 9:16 poster sized in container units |
| `server/` | Small Hono server: sync, CSV import, demo, `GET /api/wrapped?year=` |

The slides are sized in container query units, so the same component renders as a dashboard tile, a full-screen story, and a 1080×1920 image. That is deliberate: they are the storyboard for the planned **video** version, which can render the same React components frame by frame (for example with Remotion).

### Highlights and how they're decided

- **Project of the year**: the route you sent this year that took the most sessions, counting work from earlier years. A send after an earlier send is a repeat, not a project.
- **Unfinished business**: the route you worked most this year without ever sending it.
- **Hardest send**: the hardest clean ascent in the discipline you logged most, so a boulder grade is never compared with a sport grade.
- **Trips**: runs of climbing days at least 150 km from your most-visited crag.
- **Personality**: the strongest of a handful of archetypes (The Projector, The Onsight Hunter, The Globetrotter, The Mileage Machine, The Local Legend, The Boulder Gremlin, The Gear Wizard, The Weekend Warrior), with the evidence shown on the slide.

## Develop

```bash
npm test                          # unit tests (Vitest)
npm run check                     # TypeScript
node scripts/screenshot.mjs       # screenshots of a running app into ./screenshots
```

## Credits and licence

Grade score ladders and some parsing rules are adapted from [crag-stats](https://github.com/Luen/crag-stats) (AGPL-3.0), so this project is AGPL-3.0 too. Climbing data comes from your own theCrag logbook. This project isn't affiliated with theCrag.
