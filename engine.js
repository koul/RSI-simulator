"use strict";
const defaults = {
  seed: 188,
  size: 15,
  family: "Multiple routes",
  generator: "Prim",
  density: 0.16,
  terrain: 5,
  change: 4,
  planner: "A*",
  fair: true,
  transfer: false,
  alpha: 0.58,
  gamma: 0.96,
  epsilon: 0.19,
  decay: 0.965,
  goal: 30,
  penalty: 0.08,
  shape: 0.35,
  novelty: 1.4,
  limit: 400,
  pop: 4,
  mutation: 0.65,
  scale: 0.23,
  mix: 0.25,
  memory: 6,
  adaptive: true,
  selection: true,
  curriculum: true,
  recursive: true,
  frequency: 1,
  validation: 4,
  tolerance: 0,
  depth: 2,
  epochs: 4,
  max: 100,
  budget: 1e9,
  mode: "Episodes",
  custom: null,
};
const families = [
  "Multiple routes",
  "Perfect",
  "Rooms",
  "Dead ends",
  "Open",
  "Winding",
  "Weighted",
  "Dynamic",
  "Moving goal",
  "Partial",
];
const dirs = [1, 2, 4, 8],
  op = [4, 8, 1, 2],
  clamp = (x, l = 0, h = 1) => Math.min(h, Math.max(l, x)),
  mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
function rng(s) {
  return () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296;
}
function next(m, i, d) {
  return i + [-m.n, 1, m.n, -1][d];
}
function near(m, i) {
  return [0, 1, 2, 3].filter((d) => !(m.w[i] & dirs[d]));
}
function edge(m, i, d, close = false) {
  let j = next(m, i, d);
  if (j < 0 || j >= m.w.length || Math.abs((i % m.n) - (j % m.n)) > 1) return;
  m.w[i] = close ? m.w[i] | dirs[d] : m.w[i] & ~dirs[d];
  m.w[j] = close ? m.w[j] | op[d] : m.w[j] & ~op[d];
}
function maze(c, seed = c.seed) {
  if (c.custom) return structuredClone(c.custom);
  let n = c.size,
    N = n * n,
    r = rng(seed),
    m = { n, w: Array(N).fill(15), cost: Array(N).fill(1), s: 0, g: N - 1 },
    f = c.family;
  let seen = new Set(),
    edges = [],
    gen = f == "Winding" ? "Backtracker" : c.generator;
  function add(i) {
    seen.add(i);
    for (let d of [0, 1, 2, 3]) {
      let j = next(m, i, d);
      if (j >= 0 && j < N && Math.abs((j % n) - (i % n)) <= 1 && !seen.has(j))
        edges.push([i, d, j, r()]);
    }
  }
  if (gen == "Kruskal") {
    let p = m.w.map((_, i) => i),
      root = (i) => {
        while (i != p[i]) i = p[i];
        return i;
      };
    p.forEach(add);
    for (let [i, d, j] of edges.sort((a, b) => a[3] - b[3]))
      if (root(i) != root(j)) {
        p[root(i)] = root(j);
        edge(m, i, d);
      }
  } else {
    add(Math.floor(r() * N));
    while (edges.length) {
      let k = gen == "Prim" ? Math.floor(r() * edges.length) : edges.length - 1;
      let [i, d, j] = edges[k];
      edges[k] = edges.at(-1);
      edges.pop();
      if (!seen.has(j)) {
        edge(m, i, d);
        let a = edges.length;
        add(j);
        if (gen != "Prim")
          edges.push(...edges.splice(a).sort((x, y) => x[3] - y[3]));
      }
    }
  }
  for (let i = 0; i < N; i++) {
    for (let d of [1, 2])
      if (
        f == "Rooms"
          ? (d == 1 ? i % n : Math.floor(i / n)) % 4 < 3
          : r() <
            (f == "Open"
              ? 1 - c.density
              : ["Winding", "Perfect", "Dead ends"].includes(f)
                ? 0
                : c.density)
      )
        edge(m, i, d);
    if (f == "Weighted" && r() < 0.24) m.cost[i] = c.terrain;
  }
  if (f == "Dead ends") {
    let dist = search({ ...m, g: -1 }, "BFS").dist;
    m.g = +Object.keys(dist).sort((a, b) => dist[b] - dist[a])[0];
  }
  if (f == "Moving goal") m.g = 1 + Math.floor(r() * (N - 1));
  return m;
}
function distance(m, i) {
  return (
    Math.abs((i % m.n) - (m.g % m.n)) +
    Math.abs(Math.floor(i / m.n) - Math.floor(m.g / m.n))
  );
}
function search(m, alg = "A*", fair = false) {
  let dist = { [m.s]: 0 },
    prev = {},
    open = [m.s],
    order = [],
    closed = new Set(),
    trace = [];
  let key = (i) => dist[i] + (alg == "A*" ? distance(m, i) : 0);
  function path(i) {
    let a = [];
    while (i != null) {
      a.push(i);
      i = prev[i];
    }
    return a.reverse();
  }
  while (open.length) {
    let k = alg == "DFS" ? open.length - 1 : 0;
    if (!["BFS", "DFS"].includes(alg))
      for (let u = 1; u < open.length; u++)
        if (
          key(open[u]) < key(open[k]) ||
          (alg == "A*" &&
            key(open[u]) == key(open[k]) &&
            dist[open[u]] > dist[open[k]])
        )
          k = u;
    let i = open.splice(k, 1)[0];
    closed.add(i);
    order.push(i);
    if (fair) {
      let a = path(i),
        b = path(trace.at(-1)),
        u = 0;
      while (u < a.length && a[u] == b[u]) u++;
      trace.push(...b.slice(Math.max(0, u - 1), -1).reverse(), ...a.slice(u));
    }
    if (i == m.g) break;
    for (let d of near(m, i)) {
      let j = next(m, i, d),
        v = dist[i] + m.cost[j];
      if (
        !closed.has(j) &&
        (dist[j] == null || (!["BFS", "DFS"].includes(alg) && dist[j] > v))
      ) {
        if (dist[j] == null) open.push(j);
        prev[j] = i;
        dist[j] = v;
      }
    }
  }
  return {
    route: dist[m.g] != null ? (fair ? trace : path(m.g)) : [],
    order,
    dist,
    prev,
    open,
  };
}
function strategy(c) {
  return Object.fromEntries(Object.keys(bounds).map((k) => [k, c[k]]));
}
const bounds = {
  alpha: [0.05, 1],
  gamma: [0.7, 0.999],
  epsilon: [0.01, 0.65],
  decay: [0.8, 1],
  shape: [0, 2],
  novelty: [0, 5],
};
function start(a, m) {
  Object.assign(a, {
    i: m.s,
    path: [m.s],
    vis: { [m.s]: 1 },
    steps: 0,
    cost: 0,
    reward: 0,
    done: false,
    won: false,
    explore: false,
  });
}
function state(a, m, i, c) {
  return c.transfer
    ? [
        m.w[i],
        Math.sign((m.g % m.n) - (i % m.n)),
        Math.sign(Math.floor(m.g / m.n) - Math.floor(i / m.n)),
        ...near(m, i).map((d) => +!!a.vis[next(m, i, d)]),
      ].join(":")
    : i;
}
function update(q, d, l, reward, future) {
  q[d] += l.alpha * (reward + l.gamma * future - q[d]);
}
function move(a, m, c, r, ep) {
  let i = a.i,
    l = a.l,
    d,
    j,
    q;
  if (a.plan) j = a.plan.route[a.steps + 1];
  else {
    q = a.q[state(a, m, i, c)] ??= [0, 0, 0, 0];
    let ds = near(m, i),
      best = -Infinity;
    a.explore = r() < l.epsilon * l.decay ** ep;
    for (let k of ds) {
      let t = next(m, i, k),
        v = a.explore
          ? r() - (l.exploreMode === "least visited" ? a.vis[t] || 0 : 0)
          : q[k] +
            l.novelty * ((!a.vis[t] ? 1 : 0) - 0.35 * (a.vis[t] || 0)) +
            l.shape * (distance(m, i) - distance(m, t)) +
            r() * 0.00001;
      if (v > best) {
        best = v;
        d = k;
      }
    }
    j = next(m, i, d);
  }
  a.path.push(j);
  a.i = j;
  a.vis[j] = (a.vis[j] || 0) + 1;
  a.cost += m.cost[j];
  a.steps++;
  a.won = j === m.g;
  a.done = a.won || a.steps >= c.limit;
  if (q) {
    let reward =
      (a.won ? c.goal : 0) -
      c.penalty * m.cost[j] +
      l.shape * (distance(m, i) - distance(m, j));
    let b = a.q[state(a, m, j, c)] || [0, 0, 0, 0];
    const priorQ = q[d];
    update(
      q,
      d,
      l,
      reward,
      a.won
        ? 0
        : l.backup === "mean"
          ? mean(near(m, j).map((k) => b[k]))
          : Math.max(...near(m, j).map((k) => b[k])),
    );
    if (a.recordUpdates)
      a.lastQ = {
        prior: priorQ,
        current: q[d],
        action: ["North", "East", "South", "West"][d],
        reward,
        exploring: a.explore,
        from: i,
        to: j,
      };
    a.reward += reward;
    a.updates = (a.updates || 0) + 1;
  }
}
function score(a, opt) {
  return a.won ? opt / a.cost : 0;
}
// Bounded rule leaves. Each output is clamp(base + slope * history signal).
const original = {
  scale: [1, 0.3],
  prob: [1, 0],
  cross: [1, 0],
  edit: [1, 0],
  focus: [0, 0],
};
function outputs(M, h, c) {
  let signal = c.adaptive && c.memory ? 1 - mean(h.slice(-c.memory)) : 0;
  return Object.fromEntries(
    Object.entries(M).map(([k, [b, s]]) => [
      k,
      clamp(
        b + (c.depth > 1 ? s * signal : 0),
        k == "focus" ? 0 : 0.05,
        k == "focus" ? 1 : 3,
      ),
    ]),
  );
}
function valid(M) {
  return (
    Object.keys(M).length === 5 &&
    Object.keys(original).every(
      (k) =>
        Array.isArray(M[k]) &&
        M[k].length == 2 &&
        M[k].every((v) => Number.isFinite(v) && Math.abs(v) <= 3),
    )
  );
}
function edit(M, h, c, r) {
  let x = structuredClone(M),
    keys = Object.keys(M),
    o = outputs(M, h, c);
  for (let i = 0; i < 1 + (r() < o.edit * 0.35 ? 1 : 0); i++) {
    let k = keys[Math.floor(r() * keys.length)],
      j = +(c.depth > 1 && r() < 0.35);
    x[k][j] = clamp(x[k][j] + (r() * 2 - 1) * o.edit, -2, 3);
  }
  return x;
}
function tasks(c, s, count) {
  return Array.from({ length: count }, (_, i) => {
    let m = maze(
      {
        ...c,
        size: 9,
        custom: null,
        family: c.curriculum ? families[i % 5] : "Multiple routes",
      },
      s + i,
    );
    return { m, opt: search(m).dist[m.g], seed: s + i };
  });
}
function evaluate(l, set, c) {
  return set.map(({ m, opt, seed }) => {
    let a = { q: {}, l },
      r = rng(seed ^ 12345),
      scores = [],
      cc = { ...c, limit: Math.min(c.limit, 120) };
    for (let e = 0; e < 2; e++) {
      start(a, m);
      while (!a.done) move(a, m, cc, r, e);
      scores.push(score(a, opt));
    }
    return mean(scores);
  });
}
function evolve(l, M, h, c, s, set) {
  let r = rng(s),
    o = outputs(M, h, c),
    pop = [];
  for (let i = 0; i < c.pop; i++) {
    let x = { ...l };
    if (i)
      for (let [k, [lo, hi]] of Object.entries(bounds)) {
        if (r() < c.mix * o.cross && c.memory && h.length)
          x[k] = (x[k] + strategy(c)[k]) / 2;
        if (
          r() <
          c.mutation *
            o.prob *
            (k == "novelty" ? 1 + o.focus : 1 - o.focus * 0.5)
        )
          x[k] = clamp(
            x[k] + (r() * 2 - 1) * c.scale * o.scale * (hi - lo),
            lo,
            hi,
          );
      }
    let scores = evaluate(x, set, c);
    pop.push({ l: x, fitness: mean(scores), scores });
  }
  let best = c.selection
    ? pop.reduce((a, b) => (a.fitness >= b.fitness ? a : b))
    : pop.at(-1);
  return { pop, best, gain: best.fitness - pop[0].fitness };
}
function duel(c, M, N, s, h = []) {
  let train = tasks(c, s, 2),
    val = tasks(c, s + 20000, c.validation),
    base = strategy(c);
  function arm(rule) {
    let x = evolve(base, rule, h, c, s, train),
      scores = evaluate(x.best.l, val, c);
    return { l: x.best.l, scores, fitness: mean(scores) };
  }
  let before = arm(M),
    after = arm(N),
    delta = after.fitness - before.fitness,
    loss = mean(after.scores.map((v, i) => +(v < before.scores[i])));
  return {
    before,
    after,
    delta,
    loss,
    accepted: delta > 0 && loss <= c.tolerance,
    seed: s,
  };
}
function charge(c, count) {
  let t = count * 2 * Math.min(c.limit, 120);
  return { work: t * 5 + count * 32, interactions: t, evaluations: count };
}
function pay(a, c, b) {
  if (
    (["work", "evaluations", "interactions"].includes(c.mode) &&
      a[c.mode] + (b[c.mode] || 0) > c.budget) ||
    (c.mode == "ms" && a.ms >= c.budget)
  )
    return false;
  for (let k in b) a[k] += b[k];
  return true;
}
// The decision function receives geometry and the current observation only.
// It routes through previously observed cells to the goal or an unexplored cell.
function localPlan(s, known = {}) {
  return {
    known,
    route: [s],
    open: [],
    order: [],
    dist: {},
    pending: [],
    expansions: 0,
    replans: 0,
  };
}
function localDecision(p, { n, g, i, exits, cost }, alg, spend) {
  p.known[i] = { exits, cost };
  if (!p.pending.length) {
    p.replans++;
    let open = [i],
      dist = { [i]: 0 },
      prev = {},
      closed = new Set();
    const priority = (j) =>
      dist[j] + (alg === "A*" ? distance({ n, g }, j) : 0);
    while (open.length) {
      let k = alg === "DFS" ? open.length - 1 : 0;
      if (alg === "A*" || alg === "Dijkstra")
        for (let z = 1; z < open.length; z++) {
          let a = open[z],
            b = open[k];
          if (
            priority(a) < priority(b) ||
            (priority(a) === priority(b) && dist[a] > dist[b])
          )
            k = z;
        }
      if (!spend(3)) return null;
      p.expansions++;
      let j = open.splice(k, 1)[0];
      if (j === g || !p.known[j]) {
        for (let t = j; t !== i; t = prev[t]) p.pending.push(t);
        break;
      }
      closed.add(j);
      for (const t of p.known[j].exits) {
        if (closed.has(t)) continue;
        const d = dist[j] + (p.known[t]?.cost ?? 1);
        if (
          dist[t] === undefined ||
          ((alg === "A*" || alg === "Dijkstra") && d < dist[t])
        ) {
          if (dist[t] === undefined) open.push(t);
          dist[t] = d;
          prev[t] = j;
        }
      }
    }
    p.dist = dist;
    p.open = open;
    p.order = [...closed];
  }
  return p.pending.pop() ?? null;
}
function observeCell(m, i) {
  return {
    i,
    n: m.n,
    g: m.g,
    exits: near(m, i).map((d) => next(m, i, d)),
    cost: m.cost[i],
  };
}

class Run {
  constructor(c, keep) {
    this.c = c;
    this.ep = 0;
    this.gen = 0;
    this.events = [];
    this.rows = [];
    this.tick = 0;
    this.M = keep?.M || structuredClone(original);
    this.initial = structuredClone(this.M);
    this.a = Array.from({ length: 4 }, (_, i) => ({
      recordUpdates: true,
      q: keep?.q?.[i] || {},
      l: keep?.l?.[i] || strategy(c),
      h: [],
      work: 0,
      interactions: 0,
      evaluations: 0,
      ms: 0,
      wins: 0,
      best: [],
      bestCost: Infinity,
    }));
    this.begin();
  }
  event(i, type, data) {
    this.events.unshift({
      i,
      type,
      gen: this.gen,
      ep: this.ep,
      tick: this.tick,
      ...data,
    });
    this.events.length = Math.min(1200, this.events.length);
  }
  begin() {
    let c = this.c,
      shift = ["Moving goal", "Dynamic", "Unseen"].includes(c.family)
        ? Math.floor(this.ep / c.change)
        : 0;
    if (!this.m || this.shift !== shift) {
      this.a[0].known = {};
      this.shift = shift;
      this.m = maze(c, c.seed + (c.family == "Moving goal" ? 0 : shift * 997));
      if (c.family == "Moving goal")
        this.m.g =
          1 + Math.floor(rng(c.seed + shift * 997)() * (c.size ** 2 - 1));
      this.opt = search(this.m).dist[this.m.g];
      if (!this.opt) throw Error("No path to the goal");
      for (let a of this.a) {
        a.best = [];
        a.bestCost = Infinity;
      }
      this.event(0, "Maze loaded", {
        seed: c.seed + shift * 997,
        opt: this.opt,
      });
    }
    this.random = this.a.map((_, i) =>
      rng((c.seed + this.ep * 117 + i * 7919) ^ 0x876543),
    );
    for (let a of this.a) start(a, this.m);
    let a = this.a[0],
      t = performance.now();
    this.pending = false;
    if (c.fair || c.family === "Partial") {
      a.plan = localPlan(this.m.s, a.known);
      return;
    }
    if (c.mode == "ms" && a.ms >= c.budget) {
      a.done = true;
      a.plan = { route: [], order: [], dist: {}, open: [] };
      return;
    }
    a.plan = search(this.m, c.planner);
    a.ms += performance.now() - t;
    if (!pay(a, c, { work: a.plan.order.length * 3 })) {
      a.done = true;
      a.plan = { route: [], order: [], dist: {}, open: [] };
    }
    this.pending = false;
  }
  improve(i) {
    let a = this.a[i],
      c = this.c,
      s = c.seed + 100000 + this.gen * 100,
      t = performance.now();
    if (
      i == 3 &&
      c.recursive &&
      this.gen % c.frequency == 0 &&
      pay(a, c, charge(c, 2 * (c.pop * 2 + c.validation)))
    ) {
      let prev = this.M,
        n = edit(prev, a.h, c, rng(s + 17));
      if (valid(n)) {
        let result = duel(c, prev, n, s + 40, a.h);
        if (result.accepted) this.M = n;
        this.event(i, "Rule proposal", { prev, n, ...result });
      }
    }
    if (pay(a, c, charge(c, c.pop * 2))) {
      let x = evolve(
        a.l,
        i == 3 ? this.M : { ...original, scale: [1, 0] },
        a.h,
        c,
        s,
        tasks(c, s, 2),
      );
      a.pop = x.pop;
      a.h.push(x.gain);
      a.h = a.h.slice(-Math.max(1, c.memory));
      this.event(i, "Strategy trial", {
        prev: a.l,
        n: x.best.l,
        gain: x.gain,
        pop: x.pop,
        accepted: x.best.l !== a.l,
      });
      a.l = x.best.l;
    }
    a.ms += performance.now() - t;
  }
  step() {
    if (this.stop) return;
    if (this.pending) this.begin();
    this.tick++;
    let c = this.c;
    this.a.forEach((a, i) => {
      if (a.done) return;
      let t = performance.now();
      if (!i && a.plan.known) {
        const target = localDecision(
          a.plan,
          observeCell(this.m, a.i),
          c.planner,
          (w) => pay(a, c, { work: w }),
        );
        if (target === null) {
          a.done = true;
          a.ms += performance.now() - t;
          return;
        }
        a.plan.route.push(target);
      }
      if (pay(a, c, { work: i ? 5 : 1, interactions: 1 }))
        move(a, this.m, c, this.random[i], this.ep);
      else a.done = true;
      a.ms += performance.now() - t;
      if (a.won) {
        a.wins++;
        if (a.cost < a.bestCost) {
          a.bestCost = a.cost;
          a.best = a.path.slice();
          this.event(i, "Personal best", {
            steps: a.steps,
            cost: a.cost,
            efficiency: score(a, this.opt),
          });
        }
      }
    });
    if (this.a.every((a) => a.done)) {
      if (this.a.every((a) => !a.steps)) {
        this.stop = true;
        return;
      }
      this.ep++;
      const solveWork = this.a.map((a) => a.work);
      if (this.ep % c.epochs == 0) {
        this.gen++;
        this.improve(2);
        this.improve(3);
      }
      this.rows.push(
        this.a.map((a, i) => ({
          solveWork: solveWork[i],
          steps: a.steps,
          cost: a.cost,
          score: score(a, this.opt),
          won: +a.won,
          work: a.work,
          interactions: a.interactions,
          evaluations: a.evaluations,
          ms: a.ms,
          visited: Object.keys(a.vis).length,
          reward: a.reward,
        })),
      );
      this.pending = true;
      this.stop = this.gen >= c.max || this.a.every((a) => !a.steps);
    }
  }
  until(key) {
    let n = this[key];
    do this.step();
    while (!this.stop && this[key] == n);
  }
}
if (typeof module != "undefined")
  module.exports = {
    localPlan,
    localDecision,
    observeCell,
    distance,
    bounds,
    score,
    clamp,
    evolve,
    evaluate,
    move,
    start,
    charge,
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
  };
