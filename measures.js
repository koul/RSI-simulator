// Comparable endpoints for both experiments. Preserve failed and censored attempts.
const Measures = (() => {
  function summarize(rows, ref = 1, target = 0.75) {
    let cheaper = null;
    let points = [0, 0, 0, 0],
      wins = [0, 0, 0, 0],
      trace = [],
      attempts = [[], [], [], []],
      work = [0, 0, 0, 0];
    for (let row of rows) {
      row.forEach(({ value, spent, hits }, i) => {
        points[i] += value;
        wins[i] += +(value > 0);
        work[i] = spent;
        attempts[i].push(hits.find((h) => h.value >= target)?.work ?? null);
      });
      if (
        !cheaper &&
        points[ref] > 0 &&
        points[3] >= points[ref] - 1e-9 &&
        work[3] < work[ref]
      )
        cheaper = { index: trace.length + 1, saved: work[ref] - work[3] };
      trace.push(points[3] - points[ref]);
    }
    const n = rows.length,
      avg = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
    const match = attempts[3]
      .map((v, k) =>
        v != null && attempts[ref][k] != null ? v - attempts[ref][k] : null,
      )
      .filter((v) => v != null);
    let deficit = false,
      first = null,
      streak = 0,
      sustained = null;
    trace.forEach((v, k) => {
      if (v < -1e-9) deficit = true;
      if (v >= -1e-9 && deficit && !first) first = k + 1;
      streak = v > 1e-9 ? streak + 1 : 0;
      if (streak === 5 && !sustained) sustained = k + 1;
    });
    const agents = points.map((value, i) => {
      let reached = attempts[i].filter((v) => v !== null);
      return {
        points: value,
        mean: value / (n || 1),
        wins: wins[i],
        work: work[i],
        reached: reached.length,
        meanWork: reached.length ? avg(reached) : null,
        first: attempts[i].findIndex((v) => v !== null) + 1 || null,
      };
    });
    return {
      cheaper,
      n,
      ref,
      target,
      agents,
      trace,
      first,
      deficit,
      streak,
      sustained,
      paired: match.length,
      difference: match.length ? avg(match) : null,
    };
  }
  function raceRows(frames) {
    return frames.map((f) =>
      f.rows.map((r) => ({
        value: r.best,
        spent: r.spent,
        hits: r.checkpoints,
      })),
    );
  }
  function classicRows(rows) {
    return rows.map((row, j) =>
      row.map((r, i) => ({
        value: r.score,
        spent: r.work,
        hits: r.won
          ? [
              {
                value: r.score,
                work: r.solveWork - (rows[j - 1]?.[i].work || 0),
              },
            ]
          : [],
      })),
    );
  }
  // Four fixed checkpoints, paired resampling with a Bonferroni adjustment.
  function verify(data, seed) {
    let r = seed >>> 0,
      rand = () =>
        (r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296;
    return data[0].map((_, i) => {
      const values = data.map((v) => v[i]);
      if (values.some((v) => !Number.isFinite(v))) return null;
      const n = values.length,
        samples = [];
      for (let j = 0; j < 2000; j++) {
        let sum = 0;
        for (let k = 0; k < n; k++) sum += values[Math.floor(rand() * n)];
        samples.push(sum / n);
      }
      samples.sort((a, b) => a - b);
      return {
        mean: values.reduce((s, x) => s + x, 0) / n,
        lo: samples[12],
        hi: samples[1987],
      };
    });
  }
  return { summarize, raceRows, classicRows, verify };
})();
if (typeof module !== "undefined") module.exports = Measures;
