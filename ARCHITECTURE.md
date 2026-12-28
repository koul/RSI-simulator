# Architecture

The source uses plain JavaScript, native controls, a dialog, two canvas renderers and dedicated workers. It has no runtime package dependencies. This keeps the experiment usable as one portable HTML file.

- **engine.js** defines the grid, seeded generator, search routines, Q updates, bounded rule interpreter, matched validation protocol and Run state machine. It can be required by Node. It has no DOM access.
- **runner.js** owns one Run inside a worker. Step requests execute a fixed number of synchronized ticks or run to a boundary. High-speed requests yield after approximately 22 ms of computation, checked every 100 ticks. Snapshots omit Q tables except during inspection. Research batches use a separate worker with no rendering.
- **app.js** controls the shared playback clock, snapshot queue, event list and responsive panels. Workers are replaced when a fresh branch starts. The browser animates between adjacent positions independently of the learning loop.
- **render.js** draws walls, paths, heatmaps, policy arrows, search overlays, point mesh and chart layers. No random samples for rendering enter the experiment.
- **lab.js** handles the inspector, editor, genealogy, reset, teaching material, research interface, persistence, validation and exports. The last saved maze and configuration use browser-local storage. Session event history is bounded to 1,200 entries. Episode rows are bounded by 200 generations × 20 episodes.
- **tests/build.cjs** embeds the assets and a Blob worker into dist/index.html. Hosting with a restrictive content security policy needs permission for bundled scripts and blob workers. The modular version can use an external worker.

No proposed rule is executable JavaScript. Five named numeric pairs pass through a finite interpreter. External settings are checked against the form schema. The oracle and locked evaluation results are separate from the policy update and selection paths. Timing is observed with performance.now. Reproducibility compares behavior and scores, excluding timing.

## Version 2

The default entry uses race.js for the independent Competition class, competition.js for controls, replay and comparison graphics, and runner.js for isolated worker execution. The bundled worker includes both simulation engines. A separate worker handles paired trials. Up to 200 course frames are retained per live race. Select #classic or open a legacy configuration hash for Experiment 01. See [Compute Race](COMPUTE-RACE.md) for the new protocol.

## Version 3

The local planner in engine.js accepts a current observation through localDecision. race.js records each improving solution with the actual work spent so far. measures.js converts both kinds of run into comparable histories, computes target statistics, and performs paired resampling. insights.js renders the shared activity diagrams, adoption notices, comparison, conclusion and analysis. runner.js stops at accepted modifications when requested and supports independent verification workers. See [the measurement guide](V3.md).
