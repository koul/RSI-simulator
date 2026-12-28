const { test } = require("node:test"),
  assert = require("node:assert/strict");
const {
  Run,
  defaults,
  maze,
  search,
  duel,
  original,
  valid,
  edit,
  strategy,
  update,
  rng,
  tasks,
  mean,
  near,
  next,
  families,
  outputs,
  evolve,
  charge,
  move,
  start,
} = require("../engine");
for (let family of families)
  test(family + " connectivity and deterministic paths", () => {
    for (let generator of ["Prim", "Backtracker", "Kruskal"])
      for (let size of [9, 15, 31, 51]) {
        let c = { ...defaults, family, generator, size },
          m = maze(c);
        assert.deepEqual(m, maze(c));
        let a = search(m),
          b = search(m, "Dijkstra");
        assert.equal(a.dist[m.g], b.dist[m.g]);
        assert.equal(a.route[0], m.s);
        assert.equal(a.route.at(-1), m.g);
        for (let [i, j] of a.route.entries())
          if (i)
            assert(near(m, j).some((d) => next(m, j, d) == a.route[i - 1]));
      }
  });
test("local search walks through open edges", () => {
  for (let k of ["BFS", "DFS", "A*", "Dijkstra"]) {
    let m = maze(defaults),
      a = search(m, k, true);
    for (let [i, j] of a.route.entries())
      if (i) assert(near(m, j).some((d) => next(m, j, d) == a.route[i - 1]));
  }
});
test("terminal transition and reward", () => {
  let q = [0];
  update(q, 0, { alpha: 0.5, gamma: 0.9 }, 2, 4);
  assert.equal(q[0], 2.8);
  let c = { ...defaults, shape: 0 },
    a = { q: { 1: [200, 200, 200, 200] }, l: strategy(c) },
    m = { n: 2, s: 0, g: 1, cost: [1, 1], w: [13, 7] };
  start(a, m);
  move(a, m, c, rng(1), 0);
  assert.equal(a.reward, 30 - 0.08);
  assert.equal(a.q[0][1], c.alpha * a.reward);
  assert(a.done);
});
test("population includes parent, selection and diverse mutants", () => {
  let x = evolve(
    strategy(defaults),
    original,
    [],
    defaults,
    123,
    tasks(defaults, 11, 2),
  );
  assert(x.gain >= 0);
  assert.equal(x.pop.length, 4);
  assert.notDeepEqual(x.pop[0].l, x.pop[1].l);
  assert.equal(x.best.fitness, Math.max(...x.pop.map((p) => p.fitness)));
});
test("identical mechanisms tie under paired evaluation", () => {
  let x = duel(defaults, original, original, 100);
  assert.equal(x.delta, 0);
  assert.equal(x.accepted, false);
});
test("rule bounds, numerical safety and executable variation", () => {
  assert(!valid({ ...original, scale: [NaN, 1] }));
  let M = original,
    r = rng(2);
  for (let j = 0; j < 1000; j++) {
    M = edit(M, [0.1], defaults, r);
    assert(valid(M));
  }
  assert.notDeepEqual(
    outputs(M, [], defaults),
    outputs(original, [], defaults),
  );
});
test("acceptance changes future proposals and rejection preserves the rule", () => {
  let r = new Run(defaults),
    accepted = 0,
    rejected = 0;
  for (let i = 0; i < 50; i++) {
    let prev = r.M,
      h = r.a[3].h.slice();
    r.until("gen");
    let e = r.events.find((e) => e.type == "Rule proposal");
    assert.deepEqual(
      e.n,
      edit(prev, h, defaults, rng(defaults.seed + 100000 + r.gen * 100 + 17)),
    );
    assert.deepEqual(r.M, e.accepted ? e.n : prev);
    if (e.accepted) accepted++;
    else rejected++;
  }
  assert(accepted && rejected);
  let reset = new Run(defaults, { M: r.M });
  assert.deepEqual(reset.a[3].q, {});
  assert.deepEqual(reset.M, r.M);
});
test("resource ceilings include optimization", () => {
  for (let mode of ["interactions", "work", "evaluations"]) {
    let r = new Run({
      ...defaults,
      mode,
      max: 4,
      budget: mode == "evaluations" ? 20 : 10000,
    });
    while (!r.stop) r.until("gen");
    assert(r.a.every((a) => a[mode] <= r.c.budget));
  }
  assert.equal(charge(defaults, 4).work, 4928);
});
test("identical seeds reproduce learning and event histories", () => {
  let a = new Run(defaults),
    b = new Run(defaults);
  a.until("gen");
  b.until("gen");
  assert.deepEqual(a.events, b.events);
  assert.deepEqual(a.a[3].q, b.a[3].q);
  assert.equal(
    a.a[3].wins,
    a.rows.reduce((s, r) => s + r[3].won, 0),
  );
});
