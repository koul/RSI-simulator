# What the experiments measure

The default comparison holds the maze and episode horizon fixed. Each agent starts at the same cell and has the same goal. The Planner starts with local observations unless the full-map option is selected. [Version 3](V3.md) defines the new information modes and analysis metrics. Different learner random streams are deterministic. The display is synchronized, so completed agents wait for the others. The default run gives more total work to agents with outer loops.

Efficiency is optimal cost divided by actual cost on success, otherwise zero. On unweighted layouts cost equals path length. Success rate excludes unfinished episodes. The chart averages the last three observations by default. Choose a window of one for raw values. Movement is restricted to legal actions. No collision statistic is inferred from visits. A successful trajectory does not demonstrate recursive improvement.

## Matched evaluation

Each rule proposal starts two identical base strategies with empty policies and the same history signal. The incumbent and candidate each get the same population size, training mazes, evaluation horizon and pseudorandom starting streams. Each selects a strategy. Fresh two-episode rollouts on separate validation mazes measure how well those selected strategies learn. The proposal must improve the mean and keep the fraction of worse validation tasks within tolerance. Default tolerance is zero. This is an exploratory selection rule, with no per-edit significance claim.

The separate Better Improver Test compares the built-in original and current rule using fresh histories and the same base learner. Research batches independently start from the configured base. Locked evaluations are run after selection and measure learning from scratch with final strategies. No locked measurements are passed back to evolution. The suite is logically isolated in this open-source app. Repeated human tuning on its scores would invalidate a final test.

## Seeds and budgets

The unsigned 32-bit LCG uses multiplier 1664525 and increment 1013904223. Batch seeds start at the selected seed and advance by 307. Training tasks start at seed + 100000 + 100 × generation. Mechanism trials add 40, and validation adds another 20000. Independent paired tests add 5000000 to the batch seed. Locked tasks use seed + 10000000. Small evaluation tasks use 9×9 grids with two episodes limited to the lesser of 120 and the configured step cap.

One planner move costs one estimated work unit. Each expanded node costs three. One Q step costs five. An outer task evaluation reserves two full horizons plus 32 work units for proposal, bookkeeping and selection overhead. The interaction counter includes these reserved steps. The evaluations counter records candidate-task evaluations, including validation. Mechanism trials reserve two arms of twice the population plus validation count per arm. The ordinary outer loop reserves twice the population. Locked reporting costs are outside training caps. Units are illustrative estimates, distinct from FLOPs and measured time.

Caps are per agent. A proposal can be skipped if the remaining allowance cannot fund a full evaluation. Under a cap, exhausted agents can record zero scores while others continue. Full-map search is computed before accounting for expansions. Local search charges expansions as they happen. Millisecond limits are soft and can overshoot by an operation or optimization block. These details affect budget comparisons.

The paired percentile interval draws 2,000 resamples of seed-level differences with replacement and takes the 2.5th and 97.5th percentiles. Modest sample sizes, related seeds, small outer tasks, a single demo lineage, privileged maps, demonstration selection, and multiple exploratory comparisons limit inference.

## Reading

The design draws on the linked abstracts, with substantial simplification.

- [Darwin Gödel Machine](https://arxiv.org/abs/2505.22954) motivated archiving proposed changes.
- [Hyperagents](https://arxiv.org/abs/2603.19461) motivated a mutable search mechanism.
- [Red Queen](https://arxiv.org/abs/2606.26294) inspired changing environments. Scoring stays fixed here.
- [Metaⁿ](https://arxiv.org/abs/2608.24735) motivates questions about depth. This simulator caps expression depth at two.
- [Recursive self-improvement of AI research agents](https://arxiv.org/abs/2609.26457) motivated testing successive edits.
- [Waiting for Gödel](https://arxiv.org/abs/2612.06167) motivated measuring the ability to generate improvements directly.
- [Better at Tasks, Better at Self-Improvement?](https://arxiv.org/abs/2612.16674) motivated matched starts and collateral regression tracking.

This project illustrates bounded recursive meta-optimization. It makes no claim to reproduce these papers, establish general intelligence or demonstrate open-ended self-rewriting.
