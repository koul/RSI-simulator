const changes = (a, b) =>
  Object.keys(a)
    .filter((k) => JSON.stringify(a[k]) != JSON.stringify(b[k]))
    .map(
      (k) =>
        "<div><em>" +
        k +
        "</em> &nbsp; " +
        JSON.stringify(a[k]) +
        " → " +
        JSON.stringify(b[k]) +
        "</div>",
    )
    .join("") || "No change";
function detail(e) {
  pause();
  modal(
    e.type + " · Generation " + e.gen,
    "<p>" +
      names[e.i] +
      " · Episode " +
      e.ep +
      "</p>" +
      (e.prev
        ? "<h3>" +
          (e.accepted ? "Accepted" : "Rejected") +
          "</h3>" +
          changes(e.prev, e.n)
        : "") +
      (e.delta != null
        ? "<p>Validation change " +
          (e.delta * 100).toFixed(2) +
          " percentage points across " +
          e.after.scores.length +
          " fresh mazes. Regression rate " +
          e.loss * 100 +
          "%. Single proposal, exploratory evidence.</p>" +
          btn("restore", "Fork with this rule") +
          btn("rollback", "Revert to parent")
        : "") +
      "<details><summary>Full record</summary>" +
      raw(e) +
      "</details>" +
      btn("replay", "Replay to this event"),
  );
  if (e.delta != null) {
    on("restore", () => launch(R.c, false, { M: e.n }));
    on("rollback", () => launch(R.c, false, { M: e.prev }));
  }
  on("replay", () => {
    let target = e.tick;
    launch(R.c, false, keepState, false);
    function advance() {
      if (R.tick < target && !R.stop) send({ count: target - R.tick }, advance);
    }
    send({}, advance);
  });
}
function inspect(i, wide = false, index) {
  pause();
  send({ full: true }, () => {
    let a = R.a[i],
      c = R.c,
      m = R.m;
    modal(
      names[i] + " · " + (wide ? "Maze view" : "Inspect Brain"),
      "<p>" +
        [
          "Plans a path using " +
            c.planner +
            ". " +
            (c.fair || c.family == "Partial"
              ? "Discovers exits locally and replans through observed passages."
              : "Privileged reference with a complete map."),
          "Learns action values from experience using a fixed learning rule.",
          "Tests new learning strategies with a fixed population search.",
          "Tests changes to the rules that generate learning strategies.",
        ][i] +
        '</p><div class="row"><select id="layer">' +
        options([
          "Trail",
          "Optimal",
          "Heatmap",
          "Fog",
          ...(i ? ["Policy"] : []),
        ]) +
        '</select><small>Choose a cell to inspect it</small></div><div class="inspectgrid"><canvas class="maze"></canvas><div><div id="cell"></div><p>Optimal cost ' +
        R.opt +
        " · Actual cost " +
        a.cost +
        " · " +
        Object.keys(a.vis).length +
        " cells visited</p>" +
        (i
          ? "<p>" +
            (a.explore ? "Exploring" : "Exploiting") +
            " · ε " +
            fmt(a.l.epsilon * a.l.decay ** R.ep) +
            " · " +
            (c.transfer ? "Local features" : "Position states") +
            "</p><details><summary>Learning strategy & rewards</summary>" +
            raw({ strategy: a.l, rewards: R.rows.map((r) => r[i].reward) }) +
            "</details>"
          : "<details><summary>" +
            (a.plan.expansions ?? a.plan.order.length) +
            " expansions · Search frontier</summary>" +
            raw(a.plan) +
            "</details>") +
        (i > 1
          ? "<details><summary>Candidate population</summary>" +
            raw(a.pop || []) +
            "</details>"
          : "") +
        (i == 3
          ? '<h4>Improvement mechanism</h4><div class="row">' +
            Object.keys(original)
              .map((k) => btn("rule" + k, k))
              .join("") +
            '</div><div id="rule"></div><small>The interpreter, limits, scoring and acceptance test stay fixed.</small>'
          : "") +
        "</div></div>" +
        R.events
          .map((e, j) => (e.i == i ? eventHTML(e, j) : ""))
          .filter(Boolean)
          .slice(0, 8)
          .join(""),
      true,
    );
    let cv = $("article canvas");
    function show(j) {
      $("#cell").innerHTML =
        "<em>Cell " +
        ((j % m.n) + 1) +
        ", " +
        (Math.floor(j / m.n) + 1) +
        "</em> · " +
        (a.vis[j] || 0) +
        " visits" +
        raw(
          i
            ? {
                Q_NESW: a.q[state(a, m, j, c)] || [0, 0, 0, 0],
                available: near(m, j).map((x) => "NESW"[x]),
              }
            : {
                distance: a.plan.dist[j] ?? "undiscovered",
                heuristic: distance(m, j),
                frontier: a.plan.open.includes(j),
              },
        );
    }
    cv.onclick = (e) => show(cell(e, m));
    $("#layer").onchange = () => draw(cv, m, a, i, $("#layer").value);
    $("#layer").onchange();
    show(index ?? a.i);
    if (i == 3) {
      for (let k in original)
        on("rule" + k, () => {
          let [b, s] = R.M[k];
          $("#rule").innerHTML =
            "<p>" +
            {
              scale: "Mutation size",
              prob: "Mutation probability",
              cross: "Recombination probability",
              focus: "Bias toward novelty edits",
              edit: "Size and frequency of future self-edits",
            }[k] +
            '</p><div class="raw">' +
            fmt(b) +
            " + " +
            (c.depth == 1 ? 0 : fmt(s)) +
            " × " +
            fmt(c.adaptive && c.memory ? 1 - mean(a.h.slice(-c.memory)) : 0) +
            " → clamp → " +
            fmt(outputs(R.M, a.h, c)[k]) +
            "</div><small>Signal = 1 − recent mean gain when active.</small><details><summary>Accepted edits to " +
            k +
            "</summary>" +
            R.events
              .filter(
                (e) =>
                  e.type == "Rule proposal" &&
                  e.accepted &&
                  JSON.stringify(e.prev[k]) !== JSON.stringify(e.n[k]),
              )
              .map(
                (e) =>
                  "<p>G" +
                  e.gen +
                  " · " +
                  changes({ [k]: e.prev[k] }, e.n) +
                  "</p>",
              )
              .join("") +
            "</details>";
        });
      $("#edit").title = "Edit maze";
      $("#rulescale").click();
    }
  });
}
const groups = {
  Environment: {
    size: [9, 15, 21, 31, 51],
    family: [...families, "Unseen"],
    generator: ["Prim", "Backtracker", "Kruskal"],
    density: [0, 1, 0.01],
    terrain: [2, 30, 1],
    change: [1, 50, 1],
    seed: [0, 99999999, 1],
    planner: ["A*", "BFS", "DFS", "Dijkstra"],
    fair: true,
  },
  Learning: {
    transfer: true,
    alpha: [0.01, 1, 0.01],
    gamma: [0, 1, 0.001],
    epsilon: [0, 1, 0.01],
    decay: [0, 1, 0.001],
    goal: [1, 100, 1],
    penalty: [0, 2, 0.01],
    shape: [0, 2, 0.01],
    novelty: [0, 5, 0.01],
    limit: [10, 10000, 1],
  },
  Evolution: {
    pop: [2, 12, 1],
    mutation: [0, 1, 0.01],
    scale: [0, 1, 0.01],
    mix: [0, 1, 0.01],
    selection: true,
    curriculum: true,
  },
  Recursion: {
    recursive: true,
    frequency: [1, 50, 1],
    memory: [0, 40, 1],
    adaptive: true,
    validation: [2, 20, 1],
    tolerance: [0, 1, 0.01],
    depth: [1, 2, 1],
  },
  Resources: {
    epochs: [1, 20, 1],
    max: [1, 200, 1],
    mode: ["Episodes", "work", "interactions", "evaluations", "ms"],
    budget: [1, 1e9, 1],
  },
};
const fields = Object.assign({}, ...Object.values(groups));
const hints = {
  size: "Cells along each edge. Larger grids usually need a higher step limit.",
  family: "The kind of environment each agent encounters.",
  generator: "The algorithm that builds the initial spanning tree.",
  density:
    "Chance of adding an opening. Open terrain instead uses the complement.",
  terrain: "Entry cost for a difficult cell.",
  change: "Episodes before a replacement layout or goal.",
  seed: "Starting integer for the deterministic random streams.",
  planner: "Fixed search procedure for the silver agent.",
  fair: "Discover passages on arrival and replan from the observed map.",
  transfer:
    "Use walls, visit flags and direction instead of absolute positions.",
  alpha: "Fraction of the prediction error applied at each update.",
  gamma: "Weight on the next state’s estimated value.",
  epsilon: "Initial probability of trying a random legal action.",
  decay: "Factor multiplying exploration each episode.",
  goal: "Bonus on entering the destination.",
  penalty: "Negative reward per unit of terrain cost.",
  shape: "Reward and action bias per unit of Manhattan progress.",
  novelty: "Favor new neighbors and penalize repeated visits.",
  limit: "Maximum moves before an unsuccessful episode ends.",
  pop: "Number of strategies evaluated together, including the parent.",
  mutation: "Chance of perturbing a parameter before rule scaling.",
  scale: "Maximum base change as a fraction of the parameter range.",
  mix: "Probability of averaging a value with the original setting.",
  selection: "Keep the highest fitness. When off, take the last proposal.",
  curriculum: "Vary small task families. When off, use multiple routes only.",
  recursive: "Allow the fourth agent to test edits to its proposal rules.",
  frequency: "How many generations elapse between edit attempts.",
  memory: "Recent gain observations used to compute the input signal.",
  adaptive: "Allow recent training gains to influence mutation.",
  validation: "Separate validation tasks per rule comparison.",
  tolerance: "Largest allowable fraction of paired validation losses.",
  depth: "One uses constants. Two enables a response to history.",
  epochs: "Number of shared episodes before strategy selection.",
  max: "Stop after this many generations.",
  mode: "Choose the resource whose per-agent allowance is limited.",
  budget:
    "Maximum reserved resources for each agent. Ignored in Episodes mode.",
};

const labels = {
  seed: "Random seed",
  size: "Maze size",
  density: "Extra openings / obstacle density",
  terrain: "Terrain cost",
  change: "Episodes per maze",
  fair: "Equal information",
  transfer: "Shared feature states",
  alpha: "Learning rate α",
  gamma: "Discount γ",
  epsilon: "Exploration ε",
  decay: "Exploration decay",
  goal: "Goal reward",
  penalty: "Step cost penalty",
  shape: "Goal shaping",
  novelty: "Revisit avoidance",
  limit: "Steps per episode",
  pop: "Population size",
  scale: "Mutation size",
  mutation: "Mutation probability",
  mix: "Mix with baseline",
  memory: "Gain history length",
  recursive: "Enable self-edits",
  frequency: "Generations per edit",
  validation: "Validation mazes",
  tolerance: "Allowed regression fraction",
  depth: "Rule depth",
  epochs: "Episodes per generation",
  max: "Generation limit",
  mode: "Budget mode",
  budget: "Per-agent limit",
};
function selectField(k, v) {
  let f = fields[k],
    label = labels[k] || k[0].toUpperCase() + k.slice(1),
    choice = f != true && (k == "size" || typeof f[0] == "string");
  return (
    '<div class="setting"><label>' +
    label +
    (f === true
      ? '<input type="checkbox" ' + (v ? "checked" : "")
      : choice
        ? "<select"
        : '<input type="number" min="' +
          f[0] +
          '" max="' +
          f[1] +
          '" step="' +
          f[2] +
          '" required value="' +
          v +
          '"') +
    ' data-key="' +
    k +
    '">' +
    (choice
      ? f
          .map(
            (x) =>
              "<option " + (v == x ? "selected" : "") + ">" + x + "</option>",
          )
          .join("") + "</select>"
      : "") +
    "</label><small>" +
    hints[k] +
    (choice || f === true ? "" : " Range " + f[0] + "–" + f[1] + ".") +
    '</small> <button class="resetfield" type="button" data-reset="' +
    k +
    '">Default ' +
    defaults[k] +
    "</button></div>"
  );
}
function settings() {
  pause();
  modal(
    "Experiment settings",
    "<p>Applying changes starts a fresh run. Changing maze size or family removes custom geometry. The default demo starts after 16 warm-up episodes.</p><form>" +
      Object.entries(groups)
        .map(
          ([name, g], i) =>
            "<details " +
            (!i ? "open" : "") +
            "><summary>" +
            name +
            "</summary>" +
            Object.keys(g)
              .map((k) => selectField(k, R.c[k]))
              .join("") +
            "</details>",
        )
        .join("") +
      '<p>Depth 1 uses constants. Depth 2 adds a response to recent gains. Episode mode ignores the per-agent limit. Other modes cap estimated work, reserved steps, candidate trials or measured milliseconds.</p><button class="primary">Apply & restart</button></form>' +
      btn("default", "Restore defaults"),
  );
  $$("[data-reset]").forEach(
    (b) =>
      (b.onclick = () => {
        let k = b.dataset.reset,
          el = b.parentNode.querySelector("[data-key]");
        if (el.type == "checkbox") el.checked = defaults[k];
        else el.value = defaults[k];
      }),
  );
  $("form").onsubmit = (e) => {
    e.preventDefault();
    let c = { ...R.c };
    for (let el of $$("[data-key]")) {
      let k = el.dataset.key;
      c[k] =
        el.type == "checkbox"
          ? el.checked
          : typeof defaults[k] == "number"
            ? +el.value
            : el.value;
    }
    if (c.size != R.c.size || c.family != R.c.family) c.custom = null;
    launch(c);
  };
  on("default", () => launch({ ...defaults }));
}
on("settings", settings);
on("seed", settings);
function snapshot(fn) {
  pause();
  send({ full: true }, fn);
}
on("edit", () =>
  snapshot(() => {
    let m = structuredClone(R.m),
      undo = [],
      redo = [],
      drag = false,
      lastCell;
    modal(
      "Maze editor",
      '<div class="row"><select id="tool">' +
        options(["Wall", "Erase", "Start", "Goal", "Terrain", "Obstacle"]) +
        "</select>" +
        ["Undo", "Redo", "Random", "Clear", "Save", "Load"]
          .map((k) => btn(k, k))
          .join("") +
        "</div><p>Drag along cell edges to add or erase walls. Terrain costs " +
        R.c.terrain +
        ' per entry. Erase also clears terrain.</p><canvas class="maze"></canvas><label>Keep policies, strategies and rule<input id="keep" type="checkbox"></label><p>History resets in either case. Export the active maze from Export.</p><button id="challenge" class="primary">Challenge the AI</button><em id="warning"></em>',
    );
    let cv = $("article canvas"),
      paint = () => draw(cv, m, null, 0);
    function save() {
      undo.push(structuredClone(m));
      undo = undo.slice(-80);
      redo = [];
    }
    function apply(e) {
      if (!drag) return;
      let i = cell(e, m),
        s = cv.clientWidth / (m.n + 0.32),
        x = e.offsetX / s - 0.66 - (i % m.n),
        y = e.offsetY / s - 0.66 - Math.floor(i / m.n),
        d = Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : y > 0 ? 2 : 0;
      if (lastCell === i + ":" + d) return;
      lastCell = i + ":" + d;
      switch ($("#tool").value) {
        case "Start":
          m.s = i;
          break;
        case "Goal":
          m.g = i;
          break;
        case "Terrain":
          m.cost[i] = R.c.terrain;
          break;
        case "Obstacle":
          dirs.forEach((_, d) => edge(m, i, d, true));
          break;
        case "Erase":
          m.cost[i] = 1;
          edge(m, i, d);
          break;
        default:
          edge(m, i, d, true);
      }
      paint();
    }
    cv.onpointerdown = (e) => {
      save();
      drag = true;
      lastCell = null;
      cv.setPointerCapture(e.pointerId);
      apply(e);
    };
    cv.onpointermove = apply;
    cv.onlostpointercapture = () => (drag = false);
    on("Undo", () => {
      if (undo.length) {
        redo.push(m);
        m = undo.pop();
        paint();
      }
    });
    on("Redo", () => {
      if (redo.length) {
        undo.push(m);
        m = redo.pop();
        paint();
      }
    });
    on("Random", () => {
      save();
      m = maze({ ...R.c, custom: null }, randomSeed());
      paint();
    });
    on("Clear", () => {
      save();
      m = maze({ ...R.c, custom: null, family: "Open", density: 0 });
      paint();
    });
    on("Save", () => {
      localStorage.rsiMaze = JSON.stringify(m);
      $("#warning").textContent = "Saved to this browser.";
    });
    on("Load", () => {
      if (localStorage.rsiMaze) {
        save();
        m = JSON.parse(localStorage.rsiMaze);
        paint();
      } else $("#warning").textContent = "No saved maze yet.";
    });
    on("challenge", () => {
      if (!search(m).dist[m.g]) {
        $("#warning").textContent =
          "Choose distinct endpoints and connect them with a path.";
        return;
      }
      launch(
        { ...R.c, custom: m, size: m.n, family: "Perfect" },
        false,
        $("#keep").checked
          ? { M: R.M, l: R.a.map((a) => a.l), q: R.a.map((a) => a.q) }
          : null,
      );
    });
    paint();
  }),
);
on("intelligence", () =>
  snapshot(() => {
    modal(
      "The Intelligence Reset",
      "<p>Start a series of unseen mazes. All options clear experimental history and keep the current improvement mechanism.</p>" +
        [
          "Forget the maze",
          "Forget how to solve mazes",
          "Keep only the ability to improve",
        ]
          .map(
            (x, i) =>
              btn("forget" + i, x) +
              "<p>" +
              [
                "Keep shared feature values, if enabled, and strategies.",
                "Erase all action values. Keep learning strategies.",
                "Restore equal base strategies and empty policies.",
              ][i] +
              "</p>",
          )
          .join("") +
        btn("duel", "Better Improver Test · M₀ vs Mₜ"),
    );
    for (let i = 0; i < 3; i++)
      on("forget" + i, () => {
        let c = { ...R.c, seed: randomSeed(), custom: null, family: "Unseen" };
        launch(c, false, {
          M: R.M,
          l: i < 2 ? R.a.map((a) => a.l) : null,
          q: i == 0 && c.transfer ? R.a.map((a) => a.q) : null,
        });
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
          $("#cards").animate(
            [
              { opacity: 0, filter: "blur(12px)" },
              { opacity: 1, filter: "none" },
            ],
            600,
          );
        toast("Memory cleared · improvement rule preserved");
      });
    on("duel", better);
  }),
);
on("tree", () => {
  pause();
  let list = R.events
    .map((e, j) => ({ ...e, j }))
    .filter((e) => e.type == "Rule proposal")
    .reverse();
  modal(
    "Evolution tree",
    '<p>Each branch tests a mechanism. A solid ring marks adoption. Radius shows absolute validation change. Choose a node to inspect, fork or roll back.</p><input type="range" aria-label="Zoom tree" min="60" max="180" value="100"><div style="overflow:auto"><svg id="lineage" style="height:230px;width:' +
      Math.max(400, 110 * list.length + 100) +
      'px" viewBox="0 0 ' +
      Math.max(400, 110 * list.length + 100) +
      ' 230"></svg></div>' +
      (list.length ? "" : "Advance a generation to test a rule."),
  );
  let x = 35,
    html = '<text x="12" y="85" fill="currentColor">Start</text>';
  for (let [k, e] of list.entries()) {
    let u = k * 110 + 125,
      y = e.accepted ? 75 : 165,
      color = e.delta < 0 ? "#ff7894" : e.delta > 0 ? "#35ccad" : "#98a2b5";
    html +=
      '<path d="M' +
      x +
      " 96H" +
      (u - 30) +
      "L" +
      u +
      " " +
      y +
      '" fill="none" stroke="' +
      color +
      '"/><circle data-event="' +
      e.j +
      '" style="cursor:pointer" cx="' +
      u +
      '" cy="' +
      y +
      '" r="' +
      (10 + Math.abs(e.delta) * 30) +
      '" stroke="' +
      color +
      '" stroke-width="3" fill="' +
      (e.accepted ? color : "var(--panel)") +
      '"/><text x="' +
      (u - 16) +
      '" y="' +
      (y + 39) +
      '" fill="currentColor">G' +
      e.gen +
      "</text>";
    if (e.accepted) x = u;
  }
  $("#lineage").innerHTML = html;
  $("article input").oninput = (e) =>
    ($("#lineage").style.width =
      (Math.max(400, 110 * list.length + 100) * e.target.value) / 100 + "px");
});
const presets = [
  ["The First Race", "Who reaches the goal first?", { max: 1, epochs: 1 }],
  [
    "Practice Makes Perfect",
    "What changes with repeated attempts?",
    { max: 30 },
  ],
  [
    "The Surprise Exam",
    "Can local knowledge transfer?",
    { family: "Unseen", transfer: true },
  ],
  ["Forget Everything", "Which skills survive a reset?", null, "intelligence"],
  [
    "The Changing World",
    "Can agents adapt to new layouts?",
    { family: "Dynamic", change: 2 },
  ],
  [
    "The Cost of Intelligence",
    "Who benefits from limited compute?",
    { mode: "work", budget: 50000 },
  ],
  [
    "The Overfitting Trap",
    "Does repeated practice transfer to new tasks?",
    { change: 20, family: "Unseen" },
  ],
  [
    "The Recursion Race",
    "Compare constant and history-sensitive rules.",
    null,
    "research",
  ],
  [
    "The Regression Problem",
    "What happens when some losses are permitted?",
    { tolerance: 0.75 },
  ],
  [
    "The Human Challenge",
    "Design your own learning settings.",
    null,
    "settings",
  ],
  [
    "The Better Improver Test",
    "Can the current rule outperform its ancestor?",
    null,
    "intelligence",
  ],
  [
    "The Compute Multiplier",
    "Compare compute caps in Research mode.",
    null,
    "research",
  ],
];
on("presets", () => {
  modal(
    "Maze Intelligence presets",
    "<p>Choose a challenge or explore a research question. Fresh runs use the current seed.</p>" +
      presets
        .map(
          ([x, y], i) =>
            '<button class="event" id="preset' +
            i +
            '"><em>' +
            x +
            "</em>" +
            y +
            "</button>",
        )
        .join(""),
  );
  presets.forEach(([x, y, c, k], i) =>
    on("preset" + i, () =>
      i == 10
        ? better()
        : k
          ? $("#" + k).click()
          : launch({ ...defaults, seed: R.c.seed, ...c }),
    ),
  );
});
function better() {
  research(true);
}
on("research", () => research(false));
let report, job;
function research(duelMode) {
  job?.terminate();
  job = null;
  pause();
  let variants = {
    "Current settings": {},
    "Disable self-edit": { recursive: false },
    "Disable history": { memory: 0 },
    "Disable adaptation": { adaptive: false },
    "Disable selection": { selection: false },
    "Single training family": { curriculum: false },
    "No recombination": { mix: 0 },
    "Disable transfer": { transfer: false },
    "Depth 1": { depth: 1 },
    "Half work cap": {
      mode: "work",
      budget: Math.max(1, Math.floor(R.c.budget / 2)),
    },
    "DFS planner": { planner: "DFS" },
    "High mutation": { mutation: 0.95 },
  };
  modal(
    duelMode ? "Better Improver Test" : "Research mode",
    "<p>" +
      (duelMode
        ? "Compare the initial and current mechanisms on identical fresh base learners. Each arm selects a strategy on two training tasks and measures two-episode efficiency on separate validation mazes."
        : "Run paired seeds from scratch. Each run starts with the current settings and an empty policy. The locked suite tests selected learning strategies on four fresh small tasks after training.") +
      '</p><label>Paired seeds<select id="trials">' +
      options([5, 10, 30, 100]) +
      "</select></label>" +
      (duelMode
        ? ""
        : '<label>Compare with<select id="variant">' +
          options(Object.keys(variants)) +
          '</select></label><label>Training generations<input type="number" id="gens" min="1" max="200" value="5"></label>') +
      '<div class="row">' +
      btn("runBatch", "Run trials") +
      btn("switchTest", duelMode ? "Research mode" : "Better Improver Test") +
      '</div><div id="result"></div>',
  );
  if (!duelMode)
    $("#variant").onchange = () => {
      let v = $("#variant").value;
      $("#result").textContent =
        v == "Half work cap"
          ? "Baseline cap " +
            (R.c.mode == "work" ? R.c.budget : 100000) +
            " work units per agent."
          : v == "Current settings"
            ? ""
            : "Variant settings " + JSON.stringify(variants[v]);
    };
  on("switchTest", () => research(!duelMode));
  on("runBatch", () => {
    let variant = $("#variant")?.value,
      sweep = [{}],
      output = $("#result");
    if (!duelMode && variant != "Current settings") {
      if (variant == "Half work cap") {
        sweep[0] = {
          mode: "work",
          budget: R.c.mode == "work" ? R.c.budget : 100000,
        };
        sweep.push({
          mode: "work",
          budget: Math.max(1, Math.floor(sweep[0].budget / 2)),
        });
      } else sweep.push(variants[variant]);
    }
    let input = {
      batch: true,
      c: { ...R.c, max: Math.round(clamp(+$("#gens")?.value || 5, 1, 200)) },
      M: R.M,
      kind: duelMode ? "duel" : "trial",
      sweep,
      count: +$("#trials").value,
    };
    output.innerHTML = "Running paired trials… " + btn("cancel", "Cancel");
    $("#runBatch").disabled = true;
    function done(x) {
      job?.terminate();
      job = null;
      if (!output.isConnected) return;
      $("#runBatch").disabled = false;
      if (x.error) {
        output.textContent = x.error;
        return;
      }
      report = x;
      let description = duelMode
        ? "Mₜ minus M₀ validation efficiency"
        : sweep.length > 1
          ? "Self-Improver efficiency, variant minus baseline"
          : "Self-Improver minus Strategist efficiency";
      output.innerHTML =
        "<h3>" +
        description +
        "</h3><b>" +
        fmt(x.delta * 100) +
        " pp · 95% paired bootstrap interval [" +
        x.interval.map((z) => fmt(z * 100)).join(", ") +
        "]</b><p>" +
        x.count +
        " seeds · " +
        Math.round(x.ms) +
        " ms. Small samples are exploratory.</p>" +
        (duelMode
          ? "<p>" +
            x.results.filter((r) => r.delta < 0).length +
            " paired regressions. Mean within-pair loss frequency " +
            fmt(100 * mean(x.results.map((r) => r.loss))) +
            "%.</p>"
          : sweep
              .map(
                (_, j) =>
                  "<p>" +
                  (j ? variant : "Baseline") +
                  " · efficiency / locked strategy efficiency</p>" +
                  names
                    .map((name, i) => {
                      let rows = x.results
                        .filter((r, k) => k % sweep.length == j)
                        .map((r) => r.a[i]);
                      return (
                        name +
                        " &nbsp; <b>" +
                        fmt(100 * mean(rows.map((r) => r.efficiency))) +
                        "% / " +
                        (i
                          ? fmt(100 * mean(rows.map((r) => r.locked))) + "%"
                          : "—") +
                        "</b>"
                      );
                    })
                    .join("<br>"),
              )
              .join("")) +
        btn("downloadReport", "Export trial report") +
        '<canvas id="paired" style="height:200px"></canvas><details><summary>Raw results</summary>' +
        raw(x.results) +
        "</details>";
      paired(x);
      on("downloadReport", () =>
        jsonFile("trials", { ...manifest(), trial: x }),
      );
    }
    if (location.protocol == "file:") {
      done(batch(input));
      return;
    }
    job = new Worker("runner.js");
    job.onmessage = (e) => done(e.data);
    job.postMessage(input);
    on("cancel", () => {
      job.terminate();
      job = null;
      research(duelMode);
    });
  });
}
dlg.addEventListener("close", () => {
  job?.terminate();
  job = null;
});
const topics = [
  [
    "Policy",
    "A policy chooses the next move. Open a learner’s brain and choose Policy to see the highest-valued directions.",
    "The greedy arrows omit the revisit bias and exploration.",
    "Position states alias visit histories. The behavior policy is history-dependent.",
  ],
  [
    "Reinforcement learning",
    "Rewards change how promising each move looks. Exploration tries a random open direction.",
    "Q ← Q + α(r + γ max Q′ − Q). Exploration falls by a factor of decay each episode.",
    "The finite step horizon truncates episodes. Only goal transitions suppress bootstrapping.",
  ],
  [
    "Meta-learning",
    "The Strategist races different learning settings and adopts a winner.",
    "Each candidate starts from empty values on each small task.",
    "Selection on two tasks produces noisy winners and can overfit.",
  ],
  [
    "Recursive improvement",
    "The Self-Improver can change how it proposes the next change.",
    "Its edit multiplier scales edits to the rule itself.",
    "Better task scores alone cannot isolate mechanism gains. Try the paired test after resetting the policy.",
  ],
  [
    "Generalization",
    "A familiar maze can hide weaknesses. Try a new one to check for overfitting.",
    "Validation evaluates new tasks. A regression is a drop on a paired task.",
    "Repeated selection can overfit a task distribution. Locked scores never enter the optimizer.",
  ],
  [
    "Compute",
    "Trying more strategies costs extra work. Look for smaller gains as costs grow.",
    "Set the same work cap to test diminishing returns.",
    "Reserved units approximate algorithmic effort. Compare measured times separately. The simulator fixes the kernel and the hypothesis class.",
  ],
];
on("learn", () => {
  let j = 0;
  modal(
    "Learn with the maze",
    '<select id="level">' +
      options(["Beginner", "Engineer", "Researcher"]) +
      '</select><div id="topic"></div><div class="row">' +
      btn("back", "Back") +
      btn("nextLesson", "Next") +
      btn("methods", "Methodology") +
      "</div>",
  );
  function show() {
    let x = topics[j];
    $("#topic").innerHTML =
      "<h3>" +
      (j + 1) +
      " / 6 · " +
      x[0] +
      "</h3><p>" +
      x.slice(1, $("#level").selectedIndex + 2).join(" ") +
      "</p><p>Current run · " +
      R.ep +
      " completed episodes · " +
      R.events.filter((e) => e.type == "Rule proposal" && e.accepted).length +
      " accepted rules in retained history.</p>";
  }
  on("methods", () => $("#method").click());
  on("back", () => {
    j = (j + 5) % 6;
    show();
  });
  on("nextLesson", () => {
    j = (j + 1) % 6;
    show();
  });
  $("#level").onchange = show;
  show();
});
on("method", () =>
  modal(
    "Methodology",
    `<h3>What counts as improvement?</h3>
<p>Success means reaching the gold diamond within the step limit. Efficiency is optimal route cost divided by actual cost, with zero for failure. The dotted route is the best completed path. The solid line removes loops from the current walk. Muted traces show detours. The chart defaults to a trailing three-episode mean.</p>
<p>In equal information mode the Planner only sees local exits and costs on arrival. The optional full-map reference knows the layout in advance. Learners see legal moves, position, relative goal and visit counts. Q-learning combines goal reward, cost and distance shaping. Shared feature states replace coordinates with walls, goal direction and neighboring visit flags.</p>
<h3>What changes?</h3><p>The Strategist mutates six settings with a fixed operator. The Self-Improver can edit five bounded linear functions of recent gains, including its own edit scale. Identical fresh learners test each pair of mechanisms on two small training tasks and separate validation tasks. Higher mean validation efficiency and a regression fraction within tolerance are required. Ties keep the incumbent. The score, bounds, interpreter and decision rule are human-designed.</p>
<p>Each move costs one work unit for the planner or five for Q-learning. Each expansion costs three. Each outer task reserves two full episodes of up to 120 steps plus 32 overhead units. Caps are ceilings. Some remaining budget may be too small for a proposal. Recorded milliseconds depend on hardware. Demo seed 188 was selected for visual variety. Small samples and privileged maps limit conclusions.</p>
<h3>Research inspirations</h3><p>These are bounded experiments in recursive meta-optimization. The linked papers motivated the design. This simulator does not reproduce their results.</p>` +
      [
        "Darwin Gödel Machine · archived proposals",
        "Hyperagents · mutable search",
        "Red Queen · changing tasks",
        "Metaⁿ · bounded depth",
        "AI research agents · successive edits",
        "Waiting for Gödel · matched comparisons",
        "Better at Tasks · regression checks",
      ]
        .map(
          (s, i) =>
            '<div><a target="_blank" rel="noopener" href="https://arxiv.org/abs/' +
            [
              "2505.22954",
              "2603.19461",
              "2606.26294",
              "2608.24735",
              "2609.26457",
              "2612.06167",
              "2612.16674",
            ][i] +
            '">' +
            s +
            "</a></div>",
        )
        .join(""),
  ),
);
on("perf", () =>
  modal(
    "Diagnostics",
    raw({
      fps,
      stepsPerSecond: sps,
      episodesPerSecond: eps,
      workers: +!!worker + +!!job,
      heapBytes: performance.memory?.usedJSHeapSize,
      elapsedMs: performance.now() - started,
      agents: R.a.map(({ work, ms, interactions, evaluations }) => ({
        work,
        ms,
        interactions,
        evaluations,
      })),
    }),
  ),
);
function file(name, blob) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function jsonFile(name, x) {
  file(
    name + ".json",
    new Blob([JSON.stringify(x, null, 2)], { type: "application/json" }),
  );
}
function manifest() {
  return {
    version: "3.0.0",
    engine: "local-map-Q-3",
    config: R.c,
    initialRule: R.initial,
    retained: keepState,
    warmStart,
    tick: R.tick,
    platform: navigator.userAgent,
    elapsedMs: performance.now() - started,
    splits:
      "seed + generation × 100 + 100000 training, +40 duel, +20040 validation, seed +10000000 locked",
    accounting: "reserved-work-v1",
    events: R.events,
    rows: R.rows,
    mechanism: R.M,
  };
}
function validate(input) {
  let c = { ...defaults };
  for (let [k, f] of Object.entries(fields)) {
    let v = input[k] ?? c[k];
    if (
      !(f === true
        ? typeof v == "boolean"
        : k == "size" || typeof f[0] == "string"
          ? f.includes(v)
          : Number.isFinite(v) &&
            v >= f[0] &&
            v <= f[1] &&
            (f[2] != 1 || Number.isInteger(v)))
    )
      throw Error("Invalid " + k);
    c[k] = v;
  }
  let m = input.custom;
  if (m) {
    let N = c.size ** 2;
    if (
      m.n != c.size ||
      ![m.s, m.g].every((x) => Number.isInteger(x) && x >= 0 && x < N) ||
      ![m.w, m.cost].every((a) => Array.isArray(a) && a.length == N) ||
      m.w.some(
        (w, i) =>
          !Number.isInteger(w) ||
          w < 0 ||
          w > 15 ||
          near(m, i).some((d) => {
            let j = next(m, i, d);
            return (
              j < 0 ||
              j >= N ||
              Math.abs((i % m.n) - (j % m.n)) > 1 ||
              m.w[j] & op[d]
            );
          }),
      ) ||
      m.cost.some((x) => !Number.isInteger(x) || x < 1 || x > 30) ||
      !search(m).dist[m.g]
    )
      throw Error("Invalid or disconnected maze");
    c.custom = { n: m.n, s: m.s, g: m.g, w: m.w, cost: m.cost };
  }
  return c;
}
function summaryCard() {
  let cv = document.createElement("canvas");
  cv.width = 1800;
  cv.height = 785;
  let g = cv.getContext("2d");
  g.fillStyle = "#090e17";
  g.fillRect(0, 0, 1800, 785);
  g.fillStyle = "#46e8bf";
  g.font = "bold 40px Inter";
  g.fillText("RSI Playground   /   The Self-Improving Maze", 46, 68);
  g.fillStyle = "white";
  g.font = "25px Inter";
  g.fillText(
    "Seed " +
      R.c.seed +
      "    ·    1 run    ·    " +
      R.ep +
      " completed episodes    ·    " +
      (R.c.mode == "Episodes"
        ? R.c.max * R.c.epochs + " episode limit"
        : R.c.budget + " " + R.c.mode + " cap"),
    46,
    123,
  );
  R.a.forEach((a, i) => {
    let x = 46 + i * 435,
      m = document.createElement("canvas");
    m.width = 800;
    draw(m, R.m, a, i);
    g.drawImage(m, x, 165, 400, 400);
    g.fillStyle = colors[i];
    g.font = "bold 31px Inter";
    g.fillText(names[i], x, 626);
    g.font = "23px Inter";
    g.fillStyle = "#bfc9da";
    g.fillText(
      (R.ep
        ? Math.round(mean(R.rows.map((r) => r[i].won)) * 100) + "% solved"
        : "No completed runs") +
        "  ·  " +
        fmt(a.work) +
        " work",
      x,
      675,
    );
  });
  g.fillText(location.origin + location.pathname, 46, 750);
  return cv;
}
on("export", () => {
  pause();
  modal(
    "Export & share",
    '<p>Share a fresh start with the same seed, configuration and maze. Retained policies and mechanisms are included only in the JSON report.</p><div class="row">' +
      btn("share", "Copy setup link") +
      btn("save", "Save setup") +
      btn("load", "Load setup") +
      '</div><div class="row">' +
      btn("json", "Experiment JSON") +
      btn("csv", "Results CSV") +
      btn("png", "Chart PNG") +
      btn("summary", "Comparison PNG") +
      '</div><label>Import setup or report<input type="file" accept=".json" id="import"></label><small>Reports restore initial settings and any starting memory. Replay advances to the recorded tick. Timing caps may vary.</small><p id="notice"></p>',
  );
  on("share", async () => {
    let url = location.href.split("#")[0] + "#" + btoa(JSON.stringify(R.c));
    try {
      await navigator.clipboard.writeText(url);
      $("#notice").textContent = "Setup link copied.";
    } catch {
      $("#notice").textContent = url;
    }
  });
  on("save", () => {
    localStorage.rsiSetup = JSON.stringify(R.c);
    $("#notice").textContent = "Saved in this browser.";
  });
  on("load", () =>
    localStorage.rsiSetup
      ? launch(validate(JSON.parse(localStorage.rsiSetup)))
      : ($("#notice").textContent = "No saved setup."),
  );
  on("json", () => jsonFile("rsi-experiment", manifest()));
  on("csv", () => {
    if (!R.rows.length) {
      $("#notice").textContent = "Complete an episode first.";
      return;
    }
    file(
      "rsi.csv",
      new Blob(
        [
          [
            "episode,agent," + Object.keys(R.rows[0][0]).join(","),
            ...R.rows.flatMap((row, j) =>
              row.map((r, i) =>
                [j + 1, names[i], ...Object.values(r)].join(","),
              ),
            ),
          ].join("\n"),
        ],
        { type: "text/csv" },
      ),
    );
  });
  on("png", () => {
    let cv = document.createElement("canvas");
    chart(cv);
    let g = cv.getContext("2d");
    g.globalCompositeOperation = "destination-over";
    g.fillStyle = getComputedStyle(document.body).backgroundColor;
    g.fillRect(0, 0, cv.width, cv.height);
    cv.toBlob((b) => file(metrics[$("#metric").selectedIndex] + ".png", b));
  });
  on("summary", () =>
    summaryCard().toBlob((b) => file("rsi-comparison.png", b)),
  );
  $("#import").onchange = async (e) => {
    try {
      let x = JSON.parse(await e.target.files[0].text()),
        c = validate(x.config || x),
        k = x.retained;
      if (k) {
        if (
          !valid(k.M) ||
          (k.l &&
            (!Array.isArray(k.l) ||
              k.l.length != 4 ||
              k.l.some(
                (l) =>
                  Object.keys(l).length !== 6 ||
                  Object.keys(bounds).some(
                    (v) => !Number.isFinite(l[v]) || l[v] < 0 || l[v] > 5,
                  ),
              ))) ||
          (k.q &&
            (!Array.isArray(k.q) ||
              k.q.length != 4 ||
              k.q.some(
                (q) =>
                  !q ||
                  typeof q != "object" ||
                  Object.values(q).some(
                    (a) =>
                      !Array.isArray(a) ||
                      a.length != 4 ||
                      a.some((v) => !Number.isFinite(v) || Math.abs(v) > 1e8),
                  ),
              )))
        )
          throw Error("Invalid retained memory");
      }
      launch(c, false, k, false);
      let target = Number.isSafeInteger(x.tick)
        ? clamp(x.tick, 0, c.limit * c.max * c.epochs)
        : 0;
      function advance() {
        if (R.tick < target && !R.stop)
          send({ count: target - R.tick }, advance);
      }
      send({}, advance);
    } catch (err) {
      $("#notice").textContent = err.message;
    }
  };
});
if (!raceMode) {
  Insights.mount({
    race: false,
    config: () => R.c,
    ready: () => !!R,
    done: () => R.stop,
    pause,
    resume: () => {
      if (!playing && !R.stop) $("#play").click();
    },
    setFair: (fair) => launch({ ...R.c, fair }, false),
    restart: (fresh) =>
      launch(
        fresh ? { ...R.c, seed: randomSeed(), custom: null } : R.c,
        false,
        fresh ? null : keepState,
      ),
    inspect,
    detail,
    agents: () => R.a,
    count: () => R.ep,
    rows: () => Measures.classicRows(R.rows),
    events: () => R.events.filter((e) => e.type === "Rule proposal").reverse(),
  });
  try {
    if (location.hash && location.hash !== "#classic")
      launch(validate(JSON.parse(atob(location.hash.slice(1)))));
    else launch({ ...defaults }, true);
  } catch {
    toast("Invalid setup. Loading the demo.");
    launch({ ...defaults }, true);
  }
  interactive($("#graph"));
}
function paired(x) {
  let cv = $("#paired"),
    g = setup(cv),
    w = cv.clientWidth;
  let duel = x.kind == "duel";
  let pairs = duel
    ? x.results.map((r) => [r.before.fitness, r.after.fitness])
    : x.results
        .filter((_, i) => i % x.sweep.length == 0)
        .map((r) => [r.a[3].efficiency, r.a[3].locked]);
  g.font = "12px Inter";
  g.fillStyle = palette()[0];
  g.fillText(
    duel
      ? "Original → Evolved by seed"
      : "Self-Improver · baseline run vs fresh task suite",
    10,
    14,
  );
  for (let [i, pair] of pairs.entries()) {
    for (let j of [0, 1]) {
      g.fillStyle = palette()[j ? 3 : 2];
      let step = (w - 20) / pairs.length;
      g.fillRect(
        10 + i * step + j * step * 0.4,
        167 - pair[j] * 130,
        step * 0.4,
        pair[j] * 130,
      );
    }
  }
  g.fillStyle = palette()[2];
  g.fillText(duel ? "Original" : "Run mean", 10, 190);
  g.fillStyle = palette()[3];
  g.fillText(duel ? "Evolved" : "Locked strategy", 120, 190);
}
