const { Race } = require("../race"),
  { rng, mean } = require("../engine"),
  fs = require("node:fs");
function observe(c) {
  const r = new Race.Competition(c),
    frames = [];
  for (let i = 0; i < c.length; i++) frames.push(r.step());
  const agents = frames
    .at(-1)
    .rows.map((a) => ({
      wins: a.wins,
      points: a.total,
      work: a.spent,
      search: a.overhead,
    }));
  const trial = frames.map((f) => f.rows[3].decision);
  return {
    seed: c.seed,
    agents,
    firstRecovery: Race.crossing(Race.gaps(frames, 1)),
    trials: trial.filter((d) => d.work).length,
    accepted: trial.filter((d) => d.accepted).length,
  };
}
let runs = Array.from({ length: 30 }, (_, i) =>
  observe({ ...Race.base, seed: 188 + i * 307 }),
);
function compare(ref) {
  const deltas = runs.map(
    (r) => (r.agents[3].points - r.agents[ref].points) / 48,
  );
  const random = rng(188),
    s = Array.from({ length: 2000 }, () =>
      mean(deltas.map(() => deltas[Math.floor(random() * 30)])),
    ).sort((a, b) => a - b);
  return {
    delta: mean(deltas),
    interval: [s[50], s[1949]],
    ahead: deltas.filter((x) => x > 1e-9).length,
  };
}
const results = {
  config: Race.base,
  vsLearner: compare(1),
  vsStrategist: compare(2),
  recovered: runs.filter((r) => r.firstRecovery).length,
  agents: runs[0].agents.map((_, i) => ({
    efficiency: mean(runs.map((r) => r.agents[i].points / 48)),
    wins: mean(runs.map((r) => r.agents[i].wins)),
    work: mean(runs.map((r) => r.agents[i].work)),
    optimization: mean(runs.map((r) => r.agents[i].search)),
  })),
};
console.log(results, runs[0]);
fs.writeFileSync(
  "evidence/compute-race.json",
  JSON.stringify({ results, runs }, null, 2),
);
const timing = runs.map((r) =>
  observe({ ...Race.base, seed: r.seed, recursive: false }),
);
const delta = timing.map(
  (r, i) => (runs[i].agents[3].points - r.agents[3].points) / 48,
);
let random = rng(188),
  boot = Array.from({ length: 2000 }, () =>
    mean(delta.map(() => delta[Math.floor(random() * 30)])),
  ).sort((a, b) => a - b);
const contrast = {
  delta: mean(delta),
  interval: [boot[50], boot[1949]],
  ahead: delta.filter((v) => v > 1e-9).length,
};
console.log("Self-modification vs adaptive timing only", contrast);
fs.writeFileSync(
  "evidence/timing-only.json",
  JSON.stringify({ contrast, timing }, null, 2),
);
