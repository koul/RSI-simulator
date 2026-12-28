const fs = require("node:fs"),
  { Run, defaults, duel, mean, original, rng } = require("../engine");
let r = new Run({ ...defaults, max: 200 }),
  t = performance.now();
while (!r.stop) r.until("gen");
let ms = performance.now() - t;
let report = {
  config: r.c,
  ms,
  ticks: r.tick,
  rate: (r.tick * 1000) / ms,
  episodes: r.ep,
  events: r.events.length,
  accepted: r.events.filter((e) => e.type == "Rule proposal" && e.accepted)
    .length,
  heap: process.memoryUsage().heapUsed,
  M: r.M,
};
let pairs = Array.from({ length: 30 }, (_, j) =>
  duel(defaults, original, r.M, defaults.seed + 307 * j + 5000000),
);
let rand = rng(defaults.seed),
  boot = Array.from({ length: 2000 }, () =>
    mean(pairs.map(() => pairs[Math.floor(rand() * pairs.length)].delta)),
  ).sort((a, b) => a - b);
Object.assign(report, {
  original: mean(pairs.map((d) => d.before.fitness)),
  evolved: mean(pairs.map((d) => d.after.fitness)),
  delta: mean(pairs.map((d) => d.delta)),
  interval: [boot[50], boot[1949]],
  losses: pairs.filter((d) => d.delta < 0).length,
});
console.log(report);
let bench = [];
for (let j = 0; j < 10; j++) {
  let run = new Run({ ...defaults, seed: defaults.seed + 307 * j, max: 10 });
  while (!run.stop) run.until("gen");
  bench.push(
    run.a.map((a, i) => ({
      score: mean(run.rows.map((row) => row[i].score)),
      success: a.wins / run.ep,
      work: a.work,
    })),
  );
}
console.log(
  bench[0].map((a, i) =>
    Object.keys(a).map((k) => mean(bench.map((b) => b[i][k]))),
  ),
);
fs.writeFileSync(
  "evidence/benchmark.json",
  JSON.stringify({ report, pairs, bench }, null, 2),
);
