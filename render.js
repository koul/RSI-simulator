const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const names = [
    "The Planner",
    "The Learner",
    "The Strategist",
    "The Self-Improver",
  ],
  types = [
    "Classical Search",
    "Reinforcement Learning",
    "Meta-Learning",
    "Recursive Self-Improvement",
  ],
  colors = ["#c2d0e3", "#40baff", "#b18aff", "#36e6c3"],
  lightColors = ["#51647c", "#0071b4", "#7543be", "#008977"];
const paths = {
  down: "M6 9l6 6 6-6",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4",
  step: "M6 5l10 7-10 7zM19 5v14",
  skip: "M3 6l7 6-7 6zM11 6l7 6-7 6zM21 5v14",
  fast: "M2 6l8 6-8 6zM12 6l8 6-8 6z",
  reset: "M3 10a9 9 0 1 1 2 8M3 4v6h6",
  shuffle:
    "M3 6h3c6 0 6 12 12 12h3l-3-3m3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3l-3-3m3 3-3 3",
  pen: "M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4",
  settings:
    "M3 6h4m4 0h10M3 12h12m4 0h2M3 18h6m4 0h8M7 4h4v4H7zM15 10h4v4h-4zM9 16h4v4H9z",
  expand: "M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6",
  chart: "M3 3v18h18M6 15l5-6 4 3 6-8",
  activity: "M2 12h5l3-9 4 18 3-9h5",
  flask: "M9 3h6m-5 0v7L3 21h18l-7-11V3M7 15h10",
  branch: "M6 4v16M6 16q12 0 12-10M16 4h4v4h-4zM4 18h4v4H4z",
  brain:
    "M12 5a3 3 0 0 0-6 1q-4 1-2 6-3 4 2 6a3 3 0 0 0 6 1V5a3 3 0 0 1 6 1q4 1 2 6 3 4-2 6a3 3 0 0 1-6 1M6 6q0 3 2 3m10-3q0 3-2 3M5 18q0-3 3-3m11 3q0-3-3-3",
  a0: "M3 3h6v6H3zM15 15h6v6h-6zM9 6h9v5m-3-3 3 3 3-3M15 18H6v-5m-3 3 3-3 3 3",
  a1: "M5 7l7-4 7 4v10l-7 4-7-4zM5 7l14 10M5 17 19 7M12 3v18",
  a2: "M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
  a3: "M21 10a9 9 0 1 0-2 8M21 4v6h-6M17 13a5 5 0 1 1-5-6m0 4v2",
  right: "M9 6l6 6-6 6",
  pause: "M6 5h4v14H6zM14 5h4v14h-4z",
  play: "M5 4l15 8-15 8z",
};
function icon(k) {
  return (
    '<svg viewBox="0 0 24 24" fill="' +
    (["pause", "play"].includes(k) ? "currentColor" : "none") +
    '" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    paths[k] +
    '"/>' +
    (k == "a1"
      ? [
          [5, 7],
          [12, 3],
          [19, 7],
          [5, 17],
          [12, 21],
          [19, 17],
          [12, 12],
        ]
          .map(
            ([x, y]) =>
              '<circle cx="' +
              x +
              '" cy="' +
              y +
              '" r="1.45" fill="currentColor"/>',
          )
          .join("")
      : "") +
    "</svg>"
  );
}
function setup(
  cv,
  w = cv.clientWidth,
  h = cv.clientHeight,
  d = Math.min(2, devicePixelRatio),
) {
  if (cv.width != Math.round(w * d) || cv.height != Math.round(h * d)) {
    cv.width = Math.round(w * d);
    cv.height = Math.round(h * d);
  }
  let g = cv.getContext("2d");
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, w, h);
  return g;
}
function wave() {
  let cv = $("#wave"),
    g = setup(cv),
    w = cv.clientWidth,
    h = cv.clientHeight;
  for (let j = 0; j < 36; j++)
    for (let x = 0; x < w; x += 5) {
      let u = x / w,
        v = j / 36,
        y =
          h *
          (0.5 +
            0.21 * Math.sin(u * 10 + v * 2.8) +
            0.12 * Math.cos(u * 16 + v * 1.8) +
            0.51 * (v - 0.5));
      g.fillStyle =
        "rgba(51,222,195," +
        Math.max(
          0,
          Math.min(0.75, u * u * 1.15) * (1 - v * 0.55) * clamp((h - y) / 36),
        ) +
        ")";
      g.beginPath();
      g.arc(x + v * 32, y, 0.45 + 0.65 * u, 0, 7);
      g.fill();
    }
}
function draw(cv, m, a, id, mode = "", pos = null) {
  let n = m.n,
    w = cv.clientWidth || cv.width,
    g = setup(
      cv,
      w,
      w,
      cv.clientWidth ? Math.min(3, Math.max(2, devicePixelRatio)) : 1,
    ),
    s = w / (n + 0.32),
    c = colors[id],
    X = (i) => (i % n) + 0.5,
    Y = (i) => Math.floor(i / n) + 0.5;
  g.fillStyle = "#070b13";
  g.fillRect(0, 0, w, w);
  g.scale(s, s);
  g.translate(0.16, 0.16);
  g.lineCap = "round";
  g.lineJoin = "round";
  function circle(i, r, col) {
    g.fillStyle = col;
    g.beginPath();
    g.arc(X(i), Y(i), r, 0, 7);
    g.fill();
  }
  function line(p, color, width, offset = 0) {
    if (!p?.length) return;
    g.lineWidth = width;
    g.strokeStyle = color;
    g.beginPath();
    for (let i of p) g.lineTo(X(i), Y(i) + offset);
    g.stroke();
  }
  for (let i = 0; i < n * n; i++) {
    if (m.cost[i] > 1) {
      g.fillStyle = "#9b562e";
      g.fillRect(X(i) - 0.5, Y(i) - 0.5, 1, 1);
    }
    if (a?.vis[i]) {
      g.globalAlpha = mode == "Heatmap" ? clamp(a.vis[i] * 0.16) : 0.09;
      g.fillStyle = c;
      g.fillRect(X(i) - 0.5, Y(i) - 0.5, 1, 1);
      g.globalAlpha = 1;
    }
    if (a?.plan?.order.includes(i)) circle(i, 0.08, c + "6a");
    if (a?.plan?.open.includes(i)) circle(i, 0.13, c + "a0");
    if (mode == "Policy" && a?.q) {
      let q = a.q[state(a, m, i, R.c)];
      if (q) {
        let d = near(m, i).sort((x, y) => q[y] - q[x])[0];
        g.save();
        g.translate(X(i), Y(i));
        g.rotate((d * Math.PI) / 2);
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(0, -0.24);
        g.lineTo(0.16, 0.15);
        g.lineTo(-0.16, 0.15);
        g.fill();
        g.restore();
      }
    }
  }
  g.beginPath();
  for (let i = 0; i < n * n; i++) {
    let x = i % n,
      y = Math.floor(i / n);
    if (m.w[i] & 1) {
      g.moveTo(x, y);
      g.lineTo(x + 1, y);
    }
    if (m.w[i] & 8) {
      g.moveTo(x, y);
      g.lineTo(x, y + 1);
    }
  }
  g.rect(0, 0, n, n);
  g.strokeStyle = "#344056";
  g.lineWidth = 0.29;
  g.stroke();
  g.strokeStyle = "#46546c";
  g.lineWidth = 0.2;
  g.stroke();
  if (a) {
    g.setLineDash([0.12, 0.27]);
    line(
      mode == "Optimal" ? search(m).route : a.best,
      mode == "Optimal" ? "#ffce53" : c + "58",
      0.09,
    );
    g.setLineDash([]);
    if (!["Policy", "Heatmap"].includes(mode)) {
      let route = [];
      for (let i of a.path) {
        let k = route.indexOf(i);
        if (k >= 0) route.length = k + 1;
        else route.push(i);
      }
      line(a.path, c + "65", 0.11);
      g.shadowColor = c;
      g.shadowBlur = s * 0.64;
      line(route, c, 0.17);
      g.shadowBlur = 0;
      line(route, c + "39", 0.36);
      for (let j = 0; j < route.length; j += 3) circle(route[j], 0.12, c);
    }
  }
  circle(m.s, 0.32, c);
  circle(m.s, 0.2, "#101622");
  if (a && mode == "Fog")
    for (let i = 0; i < n * n; i++)
      if (!a.vis[i] && i != m.g) {
        g.fillStyle = "#060911db";
        g.fillRect(X(i) - 0.5, Y(i) - 0.5, 1, 1);
      }
  if (a) {
    g.save();
    g.translate(...(pos || [X(a.i), Y(a.i)]));
    g.shadowColor = c;
    g.shadowBlur = s;
    g.fillStyle = c;
    g.beginPath();
    g.arc(0, 0, 0.42, 0, 7);
    g.fill();
    g.shadowBlur = s * 0.4;
    g.fillStyle = "white";
    g.beginPath();
    g.arc(0, 0, 0.26, 0, 7);
    g.fill();
    g.restore();
  }
  g.save();
  g.translate(X(m.g), Y(m.g));
  g.rotate(Math.PI / 4);
  g.shadowColor = "#ffb41d";
  g.shadowBlur = s * 0.7;
  g.fillStyle = "#ffbf35";
  g.fillRect(-0.31, -0.31, 0.62, 0.62);
  g.fillStyle = "#fff2a5";
  g.fillRect(-0.14, -0.14, 0.28, 0.28);
  g.restore();
}
const metrics = [
  "Path efficiency",
  "Success rate",
  "Steps",
  "Compute cost",
  "Reward",
  "Marginal gain",
  "Strategy gain / trial",
  "Rule regression %",
  "Validation Δ",
  "First solve · steps",
];
let compare = false;
let visible = [true, true, true, true],
  smooth = 3,
  zoom = 0,
  hover = -1;
function series(k, i, run = R) {
  let rows = run.rows.map((r) => r[i]),
    v = rows.map(
      (r, j) =>
        [
          r.score * 100,
          r.won * 100,
          r.steps,
          r.work,
          r.reward,
          (r.score - (rows[j - 1]?.score || 0)) * 100,
        ][k],
    );
  if (k >= 6) {
    v.fill(null);
    for (let e of run.events)
      if (
        e.i == i &&
        e.ep &&
        e.type == (k == 6 ? "Strategy trial" : "Rule proposal")
      )
        v[e.ep - 1] = [e.gain / run.c.pop, 100 * +(e.delta < 0), e.delta][
          k - 6
        ];
    if (k == 9) {
      let found = false;
      rows.forEach((r, j) => {
        if (
          j % run.c.change == 0 &&
          ["Unseen", "Dynamic", "Moving goal"].includes(run.c.family)
        )
          found = false;
        if (!found && r.won) {
          v[j] = r.steps;
          found = true;
        }
      });
    }
  }
  let result = v.map((x, j) =>
    k >= 5 ? x : mean(v.slice(Math.max(0, j + 1 - smooth), j + 1)),
  );
  return run === R ? result.slice(-zoom) : result;
}
const fmt = (x) =>
  Math.abs(x) >= 1e6
    ? (x / 1e6).toFixed(1) + "M"
    : Math.abs(x) >= 1000
      ? (x / 1000).toFixed(1) + "k"
      : +x.toFixed(3);
function chart(cv) {
  let k = $("#metric").selectedIndex,
    data = colors.map((_, i) => series(k, i)),
    len = data[0].length,
    prior =
      compare && previous
        ? colors.map((_, i) => series(k, i, previous).slice(R.ep - len, R.ep))
        : [],
    w = cv.clientWidth || 1200,
    h = cv.clientHeight || 510,
    g = setup(cv, w, h),
    v = [...data, ...prior]
      .filter((_, i) => visible[i % 4])
      .flat()
      .filter((x) => x != null),
    hi = Math.max(...v, [0, 1, 7].includes(k) ? 100 : 0.01),
    lo = Math.min(0, ...v),
    X = (j) => 59 + (j * (w - 84)) / Math.max(1, len - 1),
    Y = (x) => h - 36 - ((h - 61) * (x - lo)) / (hi - lo);
  g.font = "11px monospace";
  g.textAlign = "right";
  for (let j = 0; j <= 4; j++) {
    let x = lo + ((hi - lo) * j) / 4;
    g.fillStyle = "#8896ac";
    g.fillText(fmt(x) + ([0, 1, 7].includes(k) ? "%" : ""), 50, Y(x) + 4);
    g.fillStyle = "#8497b42e";
    g.fillRect(59, Y(x), w - 78, 1);
  }
  g.textAlign = "center";
  g.fillStyle = "#8896ac";
  for (let j = 0; j < len; j += Math.max(1, Math.ceil(len / (w / 68))))
    g.fillText(R.ep - len + j + 1, X(j), h - 15);
  for (let e of R.events)
    if (
      e.ep > R.ep - len &&
      (e.type == "Maze loaded" || (e.type == "Rule proposal" && e.accepted))
    ) {
      g.fillStyle = e.type == "Maze loaded" ? "#ffb34455" : "#46ffbd45";
      g.fillRect(X(e.ep - 1 - R.ep + len), 19, 1, h - 55);
    }
  g.save();
  g.setLineDash([4, 4]);
  g.globalAlpha = 0.55;
  prior.forEach((a, i) => {
    if (!visible[i]) return;
    g.strokeStyle = palette()[i];
    g.beginPath();
    a.forEach((x, j) => {
      if (x != null) g.lineTo(X(j), Y(x));
    });
    g.stroke();
  });
  g.restore();
  data.forEach((a, i) => {
    if (!visible[i]) return;
    g.strokeStyle = g.fillStyle = palette()[i];
    g.lineWidth = 2;
    g.lineJoin = "round";
    g.beginPath();
    a.forEach((x, j) => {
      if (x != null) g.lineTo(X(j), Y(x));
    });
    g.stroke();
    a.forEach((x, j) => {
      if (x != null && (k >= 6 || j == len - 1 || j == hover)) {
        g.beginPath();
        g.arc(X(j), Y(x), 3, 0, 7);
        g.fill();
      }
    });
  });
  if (hover >= 0 && hover < len) {
    let x = X(hover);
    g.fillStyle = "#8593ad";
    g.fillRect(x, 12, 1, h - 40);
    let l = clamp(x + 9, 0, w - 169);
    g.fillStyle = "#121b2bf5";
    g.fillRect(l, 34, 162, 111);
    g.textAlign = "left";
    g.fillStyle = "white";
    g.fillText("Episode " + (R.ep - len + hover + 1), l + 9, 52);
    data.forEach((a, i) => {
      g.fillStyle = colors[i];
      g.fillText(
        names[i].slice(4) + " " + (a[hover] == null ? "—" : fmt(a[hover])),
        l + 9,
        73 + i * 19,
      );
    });
  }
  if (!v.length) {
    g.fillStyle = "#8492ae";
    g.fillText("Waiting for measurements", w / 2, h / 2);
  }
}
