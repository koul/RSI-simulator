# Experiment 02 · Compute Race

**When does self-improvement pay off?** All four agents tackle the same unseen maze with the same allowance in each round. The question is how much path quality each can deliver under the cap. Different agents may leave work unused.

![End of the demonstration course](evidence/race-chart.png)

## Try it

Open dist/index.html. The default run starts by computing 26 of 48 mazes on demonstration seed 188. The animated paths replay the best completed attempt from each agent, or the longest attempted route on failure. The panels show the completed round. Playback speed controls visualization only. Reset starts at maze one. The double arrow completes the entire course.

- Change the baseline on the break-even chart. Positive values favor the Self-Improver. Hover to inspect a round.
- Select an agent to see its strategy, archive, moves, cumulative score and optimization cost. Select a decision to compare the two search rules.
- Open the sliders to change budget, course length, seed, memory, scheduling or self-modification. Settings begin a fresh run.
- Use Paired trials for 5, 10 or 30 seeds. Export saves the current configuration, completed frames, decisions, and any finished trial summary. The race report is an analysis artifact. Recreate the race with its settings.
- Choose **01 · Maze Intelligence** in the experiment menu to open the earlier simulator. Its editor, teaching tools and original mechanism test remain available there.

## Course and scores

Each quarter changes the distribution, moving from 9×9 rooms to 15×15 and 21×21 mazes with loops and then 31×31 weighted terrain. Individual maze difficulty varies. The course seed advances by 7,919 per round. A separate optimal search provides the reference cost. It is excluded from all agents' work. Position, legal moves, goal direction, and local visit flags inform the learning agents. The Planner discovers walls and terrain from local observations by default. Equal information can be switched to a privileged full-map reference. See [Version 3](V3.md).

Each solved maze earns optimal cost divided by the cost of the best completed attempt. Failure earns zero. The running gap sums these scores for the Self-Improver and subtracts the sum for the chosen baseline. Break-even is the first nonnegative checkpoint following a negative gap. A marker records even a temporary recovery. It is possible to recover, fall behind again and lose the race.

The horizontal axis is the cumulative **allowance**, equal to maze number times the cap. The allocation bars give actual estimated usage. Each learner pays five units per move and may retry until the Manhattan lower bound is reached or no more moves are affordable. Each attempt lasts at most three times the number of cells. A* pays three per expansion and one per move. All agents have the same per-maze cap. Unused work expires. The planner's path is computed up front and truncated to what it can afford. These are model-specific estimates, not CPU measurements. The efficiency score differs from Experiment 01, which scores individual episodes.

## What can change

All learners start with the same policy settings and use common per-attempt random seeds. Learning persists through the course in a Q table indexed by local features. The two search agents retain the six strategies with the largest positive training gains. Recall can use an archived strategy as the parent of a new proposal. Disabling memory clears values between mazes and removes the archive. The active strategy, mechanism and timing history persist within the run.

The Strategist tests a mutation before mazes 5, 9, 13 and so on. The Self-Improver can edit the scope and spread of mutation, choose numeric, mixed or archive-based proposal operators, and modify the scale and frequency of its own future edits. Mixed operators can alter the bootstrap target from maximum to mean legal Q value or switch exploration from uniform random to random among least-visited neighbors. The accepted rule drives subsequent proposals. The fixed scheduler, scoring formula, action mask, trial protocol, and parameter bounds remain human-designed.

After the first maze, adaptive trials require at least two rounds since the last trial and a decision signal of 0.53 or more. The signal is 0.55 times recent mean inefficiency plus 0.45 times the fraction of eight rounds since the last trial, capped at one before weighting, plus 0.35 times recent mean trial gain, minus recent mean fraction of the cap spent on trials. The lookback is four mazes. The initial last-trial index is −4. This schedule is a heuristic. Turn off self-modification to isolate timing. Turn both options off for an exact fixed-optimizer control.

Each search arm pays 64 estimated units plus five per learning move. Each tests the current strategy and a mutant on two fresh 9×9 training tasks, with two episodes per task starting from empty values. Each mechanism trial runs both the current and proposed arms using the same training and validation tasks. Each winning strategy is evaluated from scratch on two additional validation tasks. The per-episode limit is the smaller of 100 and floor((0.8 × budget − 128) / 120) for two arms. For one training-only arm use divisor 40. Trials with limits below 24 are skipped. All moves from both arms count against the round budget, including rejected trials.

An arm's utility is its mean validation efficiency minus 0.1 times its work divided by (64 + 60 × episode limit). Accept edits only for higher utility, no drop in mean validation and no individual validation loss above 0.10. A cheaper proposal can therefore win at equal validation accuracy. On demo maze 15 the tested change cost 2,244 units versus 2,404. Both costs were paid. That difference alone does not guarantee future savings.

## 30-seed benchmark

Run **node tests/race-benchmark.cjs** in the source directory. Defaults use 48 mazes per seed, 16,000 estimated units per agent per maze, seeds 188 + 307 × j for j = 0 through 29. The course allowance totals 768,000 per agent. Statistics average over courses.

| Agent | Best-path efficiency | Mazes solved out of 48 | Work used | Of which optimization |
|---|---:|---:|---:|---:|
| Planner | 85.03% | 48.0 | 308,596 | 0 |
| Learner | 61.97% | 47.6 | 633,100 | 0 |
| Strategist | 61.28% | 46.4 | 633,298 | 20,909 |
| Self-Improver | 63.74% | 47.4 | 631,868 | 36,529 |

| Comparison for the Self-Improver | Mean difference | 95% paired bootstrap interval | Finishes ahead |
|---|---:|---:|---:|
| Fixed Learner | +1.78 pp | +0.60 to +2.92 pp | 22 / 30 |
| Fixed Strategist | +2.46 pp | +0.18 to +4.83 pp | 21 / 30 |
| Adaptive timing with rule edits disabled | +1.27 pp | −0.28 to +2.94 pp | 17 / 30 |

Each interval resamples 30 seed-level paired differences with replacement 2,000 times using seed 188 and takes sorted indices 50 and 1,949. These are exploratory, configuration-specific results. They are conditional on the selected curriculum and estimated cost model. The final comparison changes the number and cost of evaluation arms along with edit permission. It gives no clear evidence that the extra rule-editing loop itself pays for its cost. The Planner still has the best mean score with local observation and the chosen work weights. On 23 of 30 courses, the Self-Improver recovered from a deficit versus the Learner at least once. The count of recoveries differs from the count of final wins.

[Raw course results](evidence/compute-race.json) · [Timing-only comparison](evidence/timing-only.json)
