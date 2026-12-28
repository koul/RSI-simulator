# Measured results

The [raw data](evidence/benchmark.json) comes from running node tests/benchmark.cjs on the Cloud machine with Node 24.22.3. Time and memory are single observations and will vary.

## Same episode horizon

Ten seeds starting at 188, spaced by 307, each ran 40 episodes at the default settings. Each entry averages per-seed means. The Planner learned its map locally. Work is the mean total estimated training cost per run.

| Agent | Efficiency | Success | Work units |
|---|---:|---:|---:|
| Planner | 96.83% | 100.00% | 10,767 |
| Learner | 68.68% | 99.75% | 11,845 |
| Strategist | 67.68% | 98.75% | 111,569 |
| Self-Improver | 74.22% | 98.25% | 406,443 |

The Self-Improver’s average efficiency was highest among the learning agents. Its mean cost was about 34 times that of the Learner. Episode-matched comparisons cannot establish a compute advantage.

## Does the evolved mechanism improve learning?

One 200-generation lineage on seed 188 accepted 13 of 200 proposals. After training, the direct test compared its final rule against the original on 30 paired seeds. The original averaged 39.60% validation efficiency and the evolved rule averaged 35.44%. The paired difference was −4.17 percentage points, with a 95% paired bootstrap interval of −9.21 to +0.53 points. The evolved version lost 13 pairs. This interval includes zero. It describes task-seed uncertainty for this particular lineage.

## Implementation checks

The 800-episode headless run took 903 ms for 43,846 synchronized ticks, approximately 48,500 ticks per second. Node reported 12.7 MB heap used at completion. In the earlier release a single Chromium 156 headless observation at 1440×900 found the active demo after about 528 ms, with 60 animation callbacks per second and 11 synchronized steps per second at 1×. The bundled page reached its 400-episode limit within 2.2 seconds of switching to Max. These figures are machine-specific. Animation callbacks alone do not guarantee frame delivery.

All 34 Node tests passed. The browser interaction suite passed in Chromium 156 and Playwright WebKit 26.0. Firefox could not create a page in this environment. Edge, native Safari and physical mobile devices were not independently tested. The evidence directory includes all six requested viewport captures and recordings of the earlier app and Version 3.
