// Experiment 02. All four entries face the same sequence and per-maze cap.
const Race = ((kernel) => {
  const {
    localPlan,
    localDecision,
    observeCell,
    distance,
    defaults,
    maze,
    search,
    mean,
    rng,
    clamp,
    strategy,
    bounds,
    start,
    move,
    score,
  } = kernel;
  const base = {
    fair: true,
    seed: 188,
    budget: 16000,
    length: 48,
    memory: true,
    recursive: true,
    adaptive: true,
  };
  const initialRule = {
    spread: 0.31,
    operator: "mixed",
    target: "any",
    editSize: 0.35,
  };
  const families2 = ["Rooms", "Multiple routes", "Multiple routes", "Weighted"];
  const sizes = [9, 15, 21, 31];
  function task(c, index) {
    const level = Math.floor((index * 4) / c.length),
      seed = c.seed + index * 7919;
    const family = families2[level];
    let m = maze(
      {
        ...defaults,
        size: sizes[level],
        density: [0.26, 0.19, 0.13, 0.09][level],
        family,
      },
      seed,
    );
    return { m, opt: search(m).dist[m.g], seed, family, level };
  }
  const initLearning = () => ({
    ...strategy(defaults),
    backup: "max",
    exploreMode: "uniform",
  });
  function entry() {
    return {
      recordUpdates: true,
      q: {},
      l: initLearning(),
      rule: { ...initialRule },
      archive: [],
      history: [],
      lastTrial: -4,
      score: 0,
      spent: 0,
      overhead: 0,
      wins: 0,
    };
  }
  // Use the original policy for the fixed learner. Optional mutations change
  // either the bootstrap target or the distribution over exploratory moves.
  function attempt(a, m, seed, ep, limit) {
    start(a, m);
    let r = rng(seed),
      c = { ...defaults, transfer: true, limit };
    while (!a.done) move(a, m, c, r, ep);
  }
  function perturb(l, rule, seed, archive) {
    let r = rng(seed),
      x = { ...l };
    if (rule.operator === "recall" && archive.length)
      x = { ...archive[Math.floor(r() * archive.length)].l };
    let keys =
      rule.target === "any"
        ? Object.keys(bounds)
        : rule.target === "policy"
          ? ["epsilon", "decay", "novelty", "shape"]
          : ["alpha", "gamma"];
    let k = keys[Math.floor(r() * keys.length)],
      [lo, hi] = bounds[k];
    x[k] = clamp(x[k] + (r() * 2 - 1) * (hi - lo) * rule.spread, lo, hi);
    if (rule.operator === "mixed" || rule.operator === "recall") {
      if (rule.target != "policy" && r() < 0.5)
        x.backup = x.backup === "max" ? "mean" : "max";
      else
        x.exploreMode =
          x.exploreMode === "uniform" ? "least visited" : "uniform";
    }
    return x;
  }
  function rewrite(rule, seed) {
    let r = rng(seed),
      x = { ...rule },
      pick = (list) => list[Math.floor(r() * list.length)];
    const keys = ["spread", "operator", "target", "editSize"];
    for (let j = 0, n = 1 + +(r() < rule.editSize); j < n; j++) {
      let k = pick(keys);
      if (k === "target" || k === "operator") {
        let options =
          k === "target"
            ? ["policy", "update", "any"]
            : ["numeric", "mixed", "recall"];
        x[k] = pick(options.filter((v) => v !== x[k]));
      } else x[k] = clamp(x[k] + (r() * 2 - 1) * rule.editSize, 0.08, 0.95);
    }
    return x;
  }
  function suite(seed) {
    return [0, 1].map((i) => {
      let m = maze(
        { ...defaults, size: 9, family: i ? "Multiple routes" : "Rooms" },
        seed + i,
      );
      return { m, opt: search(m).dist[m.g], seed: seed + i };
    });
  }
  function test(l, set, horizon) {
    let work = 0;
    let scores = set.map(({ m, opt, seed }) => {
      let a = { l, q: {} },
        total = 0;
      for (let ep = 0; ep < 2; ep++) {
        attempt(a, m, seed + 100 * ep, ep, horizon);
        work += 5 * a.steps;
        total += score(a, opt) / 2;
      }
      return total;
    });
    return { scores, work, value: mean(scores) };
  }
  function arm(a, rule, seed, train, validation, horizon) {
    const proposed = perturb(a.l, rule, seed, a.archive);
    let parent = test(a.l, train, horizon),
      child = test(proposed, train, horizon);
    let winner = child.value > parent.value ? proposed : a.l;
    let check = validation ? test(winner, validation, horizon) : null;
    let work = 64 + parent.work + child.work + (check?.work || 0);
    // The comparison penalizes costly search even if both arms fit the cap.
    let utility = check
      ? check.value - (0.1 * work) / (64 + 60 * horizon)
      : null;
    return { rule, proposed, parent, child, winner, check, work, utility };
  }
  function optimize(a, i, c, index, seed) {
    let self = i === 3 && c.recursive;
    let history = a.history.slice(-4),
      recent = mean(history.map((x) => x.score));
    let recentGain = mean(history.filter((x) => x.tried).map((x) => x.gain));
    let pressure = mean(history.map((x) => x.fraction));
    let gap = index - a.lastTrial;
    let need =
      (1 - recent) * 0.55 +
      Math.min(1, gap / 8) * 0.45 +
      recentGain * 0.35 -
      pressure;
    let adaptive = i === 3 && c.adaptive;
    let horizon = Math.min(
      100,
      Math.floor((c.budget * 0.8 - 128) / (self ? 120 : 40)),
    );
    let reason =
      index === 0
        ? "Observe the first maze"
        : horizon < 24
          ? "Trial exceeds allocation"
          : adaptive
            ? gap < 2
              ? "Cooling down"
              : need < 0.53
                ? "Save work for solving"
                : null
            : index % 4 !== 0
              ? "Fixed four-maze schedule"
              : null;
    if (reason) return { reason, need, work: 0, gain: 0 };
    let train = suite(seed),
      val = self ? suite(seed + 5000000) : null;
    let before = arm(a, a.rule, seed, train, val, horizon);
    let after = self
      ? arm(a, rewrite(a.rule, seed + 29), seed, train, val, horizon)
      : null;
    let accepted =
      !!after &&
      after.utility > before.utility + 1e-10 &&
      after.check.value >= before.check.value &&
      after.check.scores.every((v, k) => v >= before.check.scores[k] - 0.1);
    let winner = accepted ? after : before;
    let old = a.l;
    a.rule = winner.rule;
    a.l = winner.winner;
    a.lastTrial = index;
    let gain = Math.max(0, winner.child.value - winner.parent.value);
    if (c.memory && gain > 0) {
      a.archive.push({ l: { ...a.l }, gain, maze: index + 1 });
      a.archive.sort((a, b) => b.gain - a.gain);
      a.archive.length = Math.min(6, a.archive.length);
    }
    return {
      need,
      before,
      after,
      old,
      accepted,
      horizon,
      gain,
      work: before.work + (after?.work || 0),
      reason: self
        ? accepted
          ? "Rule adopted"
          : "Rule retained"
        : gain > 0
          ? "Strategy adopted"
          : "Strategy retained",
    };
  }
  function compete(a, i, c, index, t) {
    const { m, opt, seed } = t;
    if (!c.memory) a.q = {};
    let decision =
      i >= 2
        ? optimize(a, i, c, index, seed + 1000000)
        : {
            work: 0,
            reason: i
              ? "Fixed learning rule"
              : c.fair
                ? "A* with local observations"
                : "A* with full map",
          };
    let work = decision.work,
      tries = 0,
      best = 0,
      path = [m.s],
      steps = 0;
    let checkpoints = [],
      expansions = 0,
      replans = 0;
    if (i === 0 && c.fair) {
      let known = {};
      const spend = (n) => {
        if (work + n > c.budget) return false;
        work += n;
        return true;
      };
      while (work + 4 <= c.budget) {
        const plan = localPlan(m.s, known),
          prior = Object.keys(known).length;
        let j = m.s,
          cost = 0;
        tries++;
        while (j !== m.g) {
          let k = localDecision(plan, observeCell(m, j), "A*", spend);
          if (k === null || !spend(1)) break;
          plan.route.push(k);
          steps++;
          j = k;
          cost += m.cost[j];
        }
        expansions += plan.expansions;
        replans += plan.replans;
        if (j === m.g) {
          known[j] = observeCell(m, j);
          if (opt / cost > best) {
            best = opt / cost;
            path = plan.route;
            checkpoints.push({ work, value: best });
          }
        } else if (!best && plan.route.length > path.length) path = plan.route;
        if (
          j !== m.g ||
          cost === distance(m, m.s) ||
          Object.keys(known).length === prior
        )
          break;
      }
    } else if (i === 0) {
      const plan = search(m),
        cost = plan.order.length * 3;
      expansions = Math.min(plan.order.length, Math.floor(c.budget / 3));
      work = Math.min(c.budget, cost);
      let count = Math.min(c.budget - work, plan.route.length - 1);
      path = plan.route.slice(0, count + 1);
      work += count;
      steps = count;
      tries = 1;
      if (path.at(-1) === m.g) {
        best = 1;
        checkpoints.push({ work, value: best });
      }
    } else {
      while (work + 5 <= c.budget) {
        let limit = Math.min(Math.floor((c.budget - work) / 5), m.n * m.n * 3);
        attempt(a, m, seed + tries * 1009, tries, limit);
        tries++;
        work += 5 * a.steps;
        steps += a.steps;
        let value = score(a, opt);
        if (value > best) checkpoints.push({ work, value });
        if (value > best || (!best && a.path.length > path.length)) {
          best = value;
          path = a.path;
        }
        if (a.won && a.cost === distance(m, m.s)) break;
      }
    }
    if (work > c.budget) throw Error("Work cap exceeded");
    a.history.push({
      score: best,
      fraction: decision.work / c.budget,
      tried: decision.work > 0,
      gain: decision.gain || 0,
    });
    a.score += best;
    a.spent += work;
    a.overhead += decision.work;
    a.wins += +(best > 0);
    return {
      checkpoints,
      expansions,
      replans,
      lastQ: a.lastQ,
      updates: a.updates || 0,
      best,
      path,
      steps,
      work,
      tries,
      decision,
      total: a.score,
      spent: a.spent,
      overhead: a.overhead,
      wins: a.wins,
      states: Object.keys(a.q).length,
      l: a.l,
      rule: a.rule,
      archive: a.archive.slice(),
    };
  }
  class Competition {
    constructor(config = {}) {
      this.c = { ...base, ...config };
      this.a = Array.from({ length: 4 }, entry);
      this.index = 0;
    }
    step() {
      if (this.index >= this.c.length) return null;
      let t = task(this.c, this.index),
        rows = this.a.map((a, i) => compete(a, i, this.c, this.index, t));
      this.index++;
      return {
        ...t,
        rows,
        round: this.index,
        allowance: this.c.budget * this.index,
      };
    }
  }
  function gaps(frames, ref) {
    return frames.map((f) => f.rows[3].total - f.rows[ref].total);
  }
  function crossing(values) {
    let behind = false;
    for (let i = 0; i < values.length; i++) {
      if (values[i] < -1e-9) behind = true;
      if (behind && values[i] >= -1e-9) return i + 1;
    }
    return null;
  }
  return {
    Competition,
    base,
    gaps,
    crossing,
    task,
    rewrite,
    initialRule,
    perturb,
  };
})(
  typeof module !== "undefined"
    ? require("./engine")
    : {
        localPlan,
        localDecision,
        observeCell,
        distance,
        defaults,
        maze,
        search,
        mean,
        rng,
        clamp,
        strategy,
        bounds,
        start,
        move,
        score,
      },
);
if (typeof module !== "undefined") module.exports.Race = Race;
