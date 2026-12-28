const { test } = require("node:test"),
  assert = require("node:assert/strict");
const { Race } = require("../race"),
  { next, near } = require("../engine");
function run(c) {
  let r = new Race.Competition(c);
  return Array.from({ length: r.c.length }, () => r.step());
}
const demo = run();
test("crossover requires a deficit and tolerates later reversals", () => {
  assert.equal(Race.crossing([0, 1, 1]), null);
  assert.equal(Race.crossing([0, -1, -0.5]), null);
  assert.equal(Race.crossing([0, -1, 0, -1]), 3);
});
test("seeds reproduce curriculum and outcomes", () => {
  assert.deepEqual(run(), demo);
  assert.deepEqual([...new Set(demo.map((f) => f.m.n))], [9, 15, 21, 31]);
  assert.equal(new Set(demo.map((f) => f.seed)).size, 48);
});
test("work and routes reconcile at low and normal allowances", () => {
  for (let frames of [run({ budget: 4000, length: 16 }), demo]) {
    let totals = [0, 0, 0, 0];
    for (let f of frames)
      f.rows.forEach((r, i) => {
        let d = r.decision,
          cap = f.allowance / f.round;
        assert(r.work <= cap);
        assert.equal((totals[i] += r.work), r.spent);
        if (i) assert.equal(r.work, d.work + 5 * r.steps);
        if (d.work) {
          assert.equal(d.work, d.before.work + (d.after?.work || 0));
          for (let a of [d.before, d.after].filter(Boolean))
            assert.equal(
              a.work,
              64 + a.parent.work + a.child.work + (a.check?.work || 0),
            );
        }
        let cost = 0;
        for (let j = 1; j < r.path.length; j++) {
          let x = r.path[j - 1],
            y = r.path[j];
          assert(near(f.m, x).some((k) => next(f.m, x, k) === y));
          cost += f.m.cost[y];
        }
        assert.equal(r.best, r.path.at(-1) === f.m.g ? f.opt / cost : 0);
      });
  }
});
test("disabling both changes recovers the fixed optimizer exactly", () => {
  for (let f of run({ adaptive: false, recursive: false, length: 16 }))
    assert.deepEqual(f.rows[3], f.rows[2]);
});
test("accepted and rejected rules persist correctly across the course", () => {
  let edits = 0,
    rejections = 0,
    rule = Race.initialRule;
  for (let f of demo) {
    let a = f.rows[3],
      d = a.decision;
    if (d.after) {
      assert.deepEqual(d.before.rule, rule);
      if (d.accepted) {
        edits++;
        assert(d.after.utility > d.before.utility);
        rule = d.after.rule;
      } else rejections++;
    }
    assert.deepEqual(a.rule, rule);
  }
  assert(edits && rejections);
});
test("archive and timing ablations", () => {
  const frames = run({ recursive: false, length: 16, memory: false });
  assert(
    frames.every((f) => !f.rows[3].archive.length && !f.rows[3].decision.after),
  );
  assert(demo.some((f) => f.rows[3].archive.length));
  assert(
    demo.some((f) => f.rows[3].decision.reason === "Save work for solving"),
  );
});
