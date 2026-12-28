<p align="center"><img src="mark.svg" width="54" alt=""></p>
<h1 align="center">RSI Playground</h1>
<p align="center"><strong>Should an agent spend its next move solving the maze or improving how it learns?</strong></p>
<p align="center">
  <a href="https://github.com/koul/RSI-simulator/raw/refs/heads/main/dist/index.html"><strong>Download the simulator</strong></a> &nbsp; · &nbsp;
  <a href="evidence/v3.mp4">Watch the walkthrough</a> &nbsp; · &nbsp;
  <a href="#try-an-experiment">Try an experiment</a>
</p>

## Screenshots

[Compute Race](evidence/compute-race.png) · [Maze Intelligence](evidence/maze-intelligence.png) · Open either image at full size

### Compute Race

![Compute Race — four agents racing on maze 26 of 48 with 16,000 work units each](https://raw.githubusercontent.com/koul/RSI-simulator/main/evidence/compute-race.png)

**Maze 26, seed 188.** The Self-Improver reaches the goal in **62 steps**. The Learner takes **106**. Yet the Self-Improver still trails by **0.04 points** across the course. Can it close the gap before maze 48?

### Maze Intelligence

![Maze Intelligence — four agents exploring the same maze in episode 17, with steps, success rates and compute totals](https://raw.githubusercontent.com/koul/RSI-simulator/main/evidence/maze-intelligence.png)

**Episode 17, seed 188.** The Learner and the Self-Improver have each taken 65 steps this episode. Their cumulative compute totals tell a different story. Select **Inspect Brain** to see what each agent learned along the way.

## Try an experiment

Open the downloaded `index.html` in a modern browser. Everything runs locally, even offline. Both experiments start at **5×**. Playback speed changes the animation while the compute budget stays fixed.

### 02 · Compute Race

Start here to see whether better strategies repay the work it takes to discover them.

1. **Finish the race.** The demo opens on maze 26. Use the double arrow to finish all 48, or reset to watch from maze one.
2. **Change the comparison.** Switch the baseline from the Learner to the Strategist on the break-even chart. A positive gap means the Self-Improver leads on cumulative score.
3. **Test the result.** Run **Paired trials** across 5, 10 or 30 seeds. Check whether the lead survives a different set of mazes.

Each solved maze earns **optimal route cost ÷ best completed route cost**. An optimal route earns one point. An unsolved maze earns zero. On weighted terrain, a longer route can cost less.

### 01 · Maze Intelligence

Open the experiment menu next to **RSI Playground** and choose **Maze Intelligence**. Switching experiments starts a fresh run.

Pause and select a cell to inspect what each agent has learned. Use the pencil to change a wall, then watch which agents adapt. For a guided test, open **Presets → The Better Improver Test** to compare the current improvement rule with its ancestor.

<details>
<summary><strong>Maze controls and shortcuts</strong></summary>

- The hollow circle marks the start, the bright dot marks the agent, and the gold diamond marks the goal.
- Press **Space** to play or pause and **Esc** to leave cinematic mode. On a phone, swipe between agents.
- Advance one step, episode or generation at a time. **Reset** returns to a paused start. The seed 188 demo begins after 16 episodes and 36 additional ticks.
- The experiment menu switches modes. **Presets** contains the 12 challenges within Maze Intelligence.

[Watch the demo](evidence/demo.mp4)

</details>

## What changes when an agent learns?

| Agent | How it spends its budget |
| --- | --- |
| **Planner** | Builds a local map and uses A* to replan as it discovers walls. |
| **Learner** | Updates the estimated value of each move using fixed Q-learning settings. |
| **Strategist** | Tests learning strategies on a fixed schedule. |
| **Self-Improver** | Tests strategies and can also change the rule that guides future searches. |

That last step is the playground’s model of **recursive self-improvement (RSI)**. The agent can change how it searches within a defined set of rules. Every trial uses work it could have spent on the maze, so a simpler agent can win. Work units estimate algorithmic effort. They do not measure CPU time or FLOPs.

[How the algorithms work](ALGORITHMS.md) · [Compute Race scoring](COMPUTE-RACE.md) · [Measured results](BENCHMARK.md) · [Limitations](LIMITATIONS.md)

## Run from source

For shareable configuration links, serve the project over HTTP with Python 3.

```sh
git clone https://github.com/koul/RSI-simulator.git
cd RSI-simulator
python3 -m http.server 4173
```

Open [Compute Race](http://localhost:4173/) or [Maze Intelligence](http://localhost:4173/#classic). Shared links reproduce the setup. Use **Export** to keep a record of a run.

<details>
<summary><strong>Build, test and benchmark</strong></summary>

Use Node.js 22+ and Python 3. The npm dependencies are for development only.

```sh
npm ci
npm test
npm run build
node tests/benchmark.cjs
node tests/race-benchmark.cjs
```

The build regenerates `dist/index.html`. With the server running on port 4173, run the browser checks in a second terminal.

```sh
npx playwright install chromium
URL=http://localhost:4173/dist/ npm run browser
node tests/race-browser.cjs
node tests/insights-browser.cjs
node tests/swipe.cjs
```

Set `CHROME` to an existing Chromium executable if needed. The main browser suite also supports `BROWSER=webkit` and `BROWSER=firefox` with the corresponding Playwright engine installed. Chromium tests refresh screenshots in `evidence/`.

</details>

<details>
<summary><strong>Publish on GitHub Pages</strong></summary>

Push the source tree to `main`. Under **Settings → Pages**, choose **Deploy from a branch**, select **main** and **/ (root)**, then save. GitHub displays the site address once deployment finishes.

For a single-file site, copy `dist/index.html` to the root of a separate publishing branch as `index.html` and select that branch instead. Keep the [font license](OFL.txt) with any separately distributed font.

</details>

## Further reading

[Experiment guide](EXPERIMENTS.md) · [Methodology](METHODOLOGY.md) · [Architecture](ARCHITECTURE.md) · [Measurement guide](V3.md)
