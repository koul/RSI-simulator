const { test } = require("node:test"),
  assert = require("node:assert/strict");
const {
  Run,
  defaults,
  localDecision,
  localPlan,
  observeCell,
  maze,
} = require("../engine");
const { Race } = require("../race");
const { summarize, classicRows, raceRows, verify } = require("../measures");
test("local observation never reads a remote wall or cost", () => {
  const m = maze(defaults);
  for (const k of ["cost", "w"])
    m[k] = new Proxy(m[k], {
      get(a, i) {
        assert.equal(i, "0");
        return a[i];
      },
    });
  const info = observeCell(m, 0);
  const p = localPlan(0);
  let first = localDecision(p, info, "A*", () => true);
  assert(info.exits.includes(first));
  assert.deepEqual(Object.keys(p.known), ["0"]);
});
test("equal-information planning charges expansion at decision time", () => {
  for (let planner of ["A*", "BFS", "DFS", "Dijkstra"]) {
    const r = new Run({ ...defaults, planner, limit: 10000 });
    assert.equal(r.a[0].plan.order.length, 0);
    r.until("ep");
    let a = r.a[0];
    assert(a.won);
    assert(a.plan.replans > 1);
    assert.equal(a.work, a.steps + a.plan.expansions * 3);
  }
});
test("full map is optional and partial always uses local knowledge", () => {
  let a = new Run({ ...defaults, fair: false });
  assert(a.a[0].plan.route.length > 1);
  assert.equal(
    new Run({ ...defaults, fair: false, family: "Partial" }).a[0].plan.route
      .length,
    1,
  );
});
test("local planner never exceeds its allowance even if cut off mid-search", () => {
  const r = new Race.Competition({ budget: 37, length: 4 });
  for (let j = 0; j < 4; j++) {
    const a = r.step().rows[0];
    assert(a.work <= 37);
    assert.equal(a.work, a.expansions * 3 + a.steps);
  }
});
test("first recovery, sustained lead, a later loss and cheaper checkpoint are distinct", () => {
  const rows = [0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0].map((v, j) =>
    [0, 0.5, 0, v].map((value, i) => ({
      spent: (j + 1) * (i === 3 ? 5 : 8),
      value,
      hits: [],
    })),
  );
  const s = summarize(rows);
  assert.equal(s.first, 2);
  assert.equal(s.sustained, 7);
  assert.equal(s.streak, 0);
  assert.deepEqual(s.cheaper, { index: 2, saved: 6 });
});
test("misses excluded from conditional cost and kept in hit counts", () => {
  let rows = [
    [0, 1, 0, 1],
    [0, 1, 0, 0],
    [0, 0, 0, 1],
  ].map((a) =>
    a.map((value, i) => ({
      hits: value
        ? [
            { value: 0.5, work: 2 },
            { value, work: i * 10 },
          ]
        : [],
      value,
      spent: 100,
    })),
  );
  let m = summarize(rows, 1, 0.75);
  assert.equal(m.agents[1].reached, 2);
  assert.equal(m.agents[3].meanWork, 30);
  assert.equal(m.difference, 20);
  assert.equal(m.paired, 1);
  assert.equal(m.agents[0].meanWork, null);
});
test("classic work-to-hit excludes optimization performed after the solve", () => {
  let r = new Run({ ...defaults, epochs: 1 });
  r.until("ep");
  let rows = classicRows(r.rows);
  assert(r.rows[0][3].work > r.rows[0][3].solveWork);
  assert.equal(rows[0][0].hits[0].work, r.a[0].work);
});
test("actual race checkpoints reconcile, including optimization costs", () => {
  let r = new Race.Competition({ length: 16 });
  for (let j = 0; j < 16; j++) {
    let f = r.step();
    for (let [i, a] of f.rows.entries()) {
      assert.equal(a.checkpoints.at(-1)?.value || 0, a.best);
      assert(
        a.checkpoints.every(
          (x) => x.work > a.decision.work && x.work <= a.work,
        ),
      );
      if (i === 0) assert.equal(a.work, a.expansions * 3 + a.steps);
    }
    assert.equal(raceRows([f])[0].length, 4);
  }
});
test("paired intervals are deterministic and incomplete checkpoints are flagged", () => {
  let d = Array.from({ length: 10 }, (_, i) => [
    0,
    0.5,
    -1,
    i === 0 ? null : 1,
  ]);
  const x = verify(d, 12);
  assert.deepEqual(x, verify(d, 12));
  assert.equal(x[0].lo, 0);
  assert.equal(x[1].lo, 0.5);
  assert.equal(x[2].hi, -1);
  assert.equal(x[3], null);
});
test("privileged reference changes only the planner in compute race", () => {
  const local = new Race.Competition({ length: 16 }),
    full = new Race.Competition({ length: 16, fair: false });
  for (let i = 0; i < 16; i++)
    assert.deepEqual(local.step().rows.slice(1), full.step().rows.slice(1));
});
