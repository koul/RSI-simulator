# Experiment guide

Import the sample JSON files through Export. Configurations load paused. Use Play or Next generation.

1. **First race** compares wall-clock playback on an identical grid. The planner discovers passages locally by default. Switch to the full-map reference to measure the effect of prior knowledge.
2. **Practice** repeats the maze. Compare path efficiency, success and compute. The success statistic is cumulative.
3. **Surprise exam** uses transferable features and new environments. Compare against the no-transfer ablation.
4. **Forget everything** opens Intelligence Reset. Preserve shared features, preserve only learning settings and mechanism, or restart from equal base learners with just the mechanism.
5. **Changing world** regenerates between episodes. Look for lost efficiency after each gold mark.
6. **Cost of intelligence** caps estimated work. Watch for proposals that no longer fit.
7. **Overfitting** lengthens practice blocks. Use research mode for fresh task measurements.
8. **Recursion race** opens research mode. Compare depth one against default depth two. This varies expression complexity.
9. **Regression** permits some individual validation losses. Inspect the before and after arrays.
10. **Human challenge** opens the settings. Tune the common base strategy. The fixed learner retains it while the outer optimizers can change it.
11. **Better Improver Test** compares the current mechanism against the original. Run it after an accepted edit. Otherwise identical rules should tie.
12. **Compute multiplier** opens research mode. Choose Half work cap, repeat at several budgets, and compare the raw agent results. The app does not fit an automatic equivalence frontier.

## Reproduce the reported runs

Import samples/lineage.json, run at Max until finished, open Intelligence Reset → Better Improver Test, choose 30 and run. For the four-agent comparison start from samples/demo.json and choose Research mode, 10 paired seeds, 10 generations and Current settings. Running node tests/benchmark.cjs writes the independent benchmark output.

## Follow-up questions

- Does adaptation help on much larger tasks when optimization uses only 9×9 grids?
- How stable is validation gain across several independently evolved lineages?
- Does the ranking survive calibrated hardware costs, local traversal and a held-out maze family?
- Would a multi-round mechanism test detect edits that affect only the next self-edit?
