# RSI Playground · Version 3

[New features and measurement guide](V3.md) · [Watch the walkthrough](evidence/v3.mp4)

Both experiments start with equal information. Use the learning diagrams, discovery spotlight and Analysis panel to inspect what changed and how much it cost.

**Experiment 02 · Compute Race** opens by default. Watch four agents work within the same per-maze cap, track the first break-even point and inspect what each strategy trial costs. See [the protocol, benchmark and limitations](COMPUTE-RACE.md).

![Compute Race](evidence/race-desktop.png)

## Experiment 01 · Maze Intelligence

Select it from the experiment menu, or append #classic to the hosted URL. Both experiments start at 5×. Selecting the current experiment closes the menu. Switching experiments starts a new run.

**Can AI get better at getting better?** Four agents share a seeded maze. Change the walls, inspect what each agent knows, and test an evolved improvement rule against its ancestor.

[Watch the demo](evidence/demo.mp4) · [Methods](METHODOLOGY.md) · [Experiment guide](EXPERIMENTS.md) · [Measured results](BENCHMARK.md) · [Limits](LIMITATIONS.md)

![The four agents solving the same maze](evidence/1440x900.png)

## Publish on GitHub Pages

1. Push this project to the main branch, keeping the source index.html and its assets together.
2. Under **Settings → Pages**, select **Deploy from a branch**, choose **main** and **/ (root)**, then save.
3. Use the website address shown by Pages once deployment finishes. Opening the HTML on github.com shows source. The Pages URL runs the app.

For a single-file deployment, copy dist/index.html to the root of a separate publishing branch as index.html and select that branch in Pages. No build service, server application, API key, tracking or runtime downloads are needed.

## Run locally

Open dist/index.html in a modern browser, or serve the project folder with `python3 -m http.server 4173` and visit http://localhost:4173/. Use HTTP for share links and accurate deployment testing. The unbundled source uses a main-thread fallback on file URLs.

## Build and verify

Node 22+ and Python 3 are sufficient for development. The only npm dependencies are development tools.

```sh
npm ci
npm test
npm run build
node tests/benchmark.cjs
node tests/race-benchmark.cjs
npm start
```

In a second terminal, run the browser suite against the served build.

```sh
npx playwright install chromium
URL=http://localhost:4173/dist/ npm run browser
node tests/race-browser.cjs
node tests/insights-browser.cjs
```

Set CHROME to an existing Chromium executable if needed. The test defaults to /usr/bin/chromium when available. Set BROWSER=webkit or BROWSER=firefox for another installed Playwright engine. Browser tests write six full-page screenshots into evidence for Chromium. Rebuilding regenerates dist/index.html. Include the font license if redistributing the separate font.

## Experiment 01 controls

Seed 188 starts after 16 genuine episodes and 36 further ticks. Pause and select any cell. The hollow circle is the start, the bright marker is the agent and the gold diamond is the goal. Use the separate Presets button beside the experiment selector for all 12 challenges. The pencil edits the maze. Reset returns to a paused start. Step, episode and generation controls advance the shared clock. The sliders open settings. Press Space with the page focused for playback and Escape to exit cinematic mode.

On a phone swipe among the synchronized panels. The links under the chart open the reset, lineage, research and diagnostic views. The simulation pauses on inspection so the state stays available for examination. Resume with Play.

Run `node tests/swipe.cjs` with the server running to test a horizontal touch gesture on the bundled maze canvas in Chromium.
