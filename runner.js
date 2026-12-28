if (typeof importScripts == "function")
  importScripts("engine.js", "race.js", "measures.js");
let run, competition;
function execute({ init, keep, warm, key, count, full, stopAtEdit }) {
  if (init) {
    run = new Run(init, keep);
    if (warm) {
      for (let i = 0; i < 16; i++) run.until("ep");
      for (let i = 0; i < 36; i++) run.step();
    }
  }
  if (key) run.until(key);
  let t = performance.now();
  for (let i = 0; i < count && !run.stop; i++) {
    run.step();
    if (
      stopAtEdit &&
      run.pending &&
      run.events
        .slice(0, 3)
        .some(
          (e) =>
            e.tick === run.tick && e.type === "Rule proposal" && e.accepted,
        )
    )
      break;
    if (i % 100 == 99 && performance.now() - t > 22) break;
  }
  return {
    ...run,
    random: null,
    a: run.a.map(({ q, ...rest }) => ({ ...rest, q: full ? q : null })),
  };
}
if (typeof importScripts == "function")
  onmessage = (e) => {
    try {
      if (e.data.verify) {
        postMessage(checkSeed(e.data));
        return;
      }
      if (e.data.race) {
        if (e.data.config) competition = new Race.Competition(e.data.config);
        const frames = [];
        for (let j = 0; j < e.data.count; j++) {
          const f = competition.step();
          if (!f) break;
          frames.push(f);
          if (e.data.stopAtEdit && f.rows[3].decision.accepted) break;
        }
        postMessage(frames);
        return;
      }
      postMessage(e.data.batch ? batch(e.data) : execute(e.data));
    } catch (err) {
      postMessage({ error: err.message });
    }
  };
function batch({ c, M, kind, sweep, count }) {
  let results = [],
    t = performance.now();
  for (let j = 0; j < count; j++) {
    let seed = c.seed + j * 307;
    if (kind == "duel") {
      let d = duel(c, original, M, seed + 5000000);
      results.push({ pairSeed: seed, ...d });
      continue;
    }
    for (let override of sweep) {
      let r = new Run({ ...c, ...override, seed });
      while (!r.stop) r.until("gen");
      let locked = tasks(c, seed + 10000000, 4);
      let a = r.a.map((x, i) => {
        let rows = r.rows.map((z) => z[i]),
          hit = rows.findIndex((y) => y.won),
          scores = rows.map((y) => y.score);
        return {
          efficiency: mean(scores),
          success: mean(rows.map((y) => y.won)),
          first: hit < 0 ? null : hit + 1,
          workToSolve: rows[hit]?.work ?? null,
          final: scores.at(-1),
          work: x.work,
          interactions: x.interactions,
          evaluations: x.evaluations,
          ms: x.ms,
          locked: i ? mean(evaluate(x.l, locked, r.c)) : null,
        };
      });
      results.push({ seed, override, a, episodes: r.ep, M: r.M });
    }
  }
  let differences = results
    .filter((_, j) => j % sweep.length == 0)
    .map((v, j) =>
      kind == "duel"
        ? v.delta
        : sweep.length == 1
          ? v.a[3].efficiency - v.a[2].efficiency
          : results[j * 2 + 1].a[3].efficiency - v.a[3].efficiency,
    );
  let random = rng(c.seed),
    samples = Array.from({ length: 2000 }, () =>
      mean(differences.map(() => differences[Math.floor(random() * count)])),
    ).sort((a, b) => a - b);
  return {
    kind,
    c,
    M,
    sweep,
    count,
    results,
    delta: mean(differences),
    interval: [samples[50], samples[1949]],
    ms: performance.now() - t,
  };
}

function checkSeed({ race, c, ref }) {
  let n = race ? c.length : c.epochs * c.max;
  let run = race ? new Race.Competition(c) : new Run(c);
  let gap = 0,
    trace = [];
  for (let i = 0; i < n; i++) {
    if (race) {
      let a = run.step().rows;
      gap += a[3].best - a[ref].best;
    } else {
      run.until("ep");
      if (!run.rows[i]) break;
      gap += run.rows[i][3].score - run.rows[i][ref].score;
    }
    trace.push(gap / (i + 1));
  }
  return [1, 2, 3, 4].map((k) => trace[Math.ceil((k * n) / 4) - 1] ?? null);
}
