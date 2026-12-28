if (raceMode) {
  document.body.classList.add("race");
  document.title = "RSI Playground · Compute Race";

  $("#hero h1").innerHTML = "When does self-improvement <em>pay off?</em>";
  $("#hero p").textContent =
    "Four agents, one compute budget each. Paths replay completed attempts. Every strategy trial uses part of the solving budget.";
  $(".tools").innerHTML = `
 <button class="primary" id="play"></button>
 <button id="nextRound" title="Next maze">${icon("step")}</button>
 <button id="finish" title="Run to the end">${icon("fast")}</button>
 <button id="reset" title="Restart from maze one">${icon("reset")}</button>
 <select title="Path replay speed" id="rate" aria-label="Replay speed">${options(["1×", "2×", "5×", "10×"])}</select>
 <span class="divider"></span><button id="new">${icon("shuffle")} New seed</button>
 <button id="cap"></button><span class="grow"></span><button id="quickGap" title="Jump to break-even chart"></button>
 <span id="live">Preparing the course…</span><button id="settings" title="Race settings">${icon("settings")}</button>`;
  $("#rate").value = defaultSpeed;
  $("#lower").innerHTML = `
 <section class="box"><div class="heading"><h2>${icon("chart")} RSI break-even</h2>
 <select id="ref" aria-label="Comparison agent">${options(["vs Learner", "vs Strategist", "vs Planner"])}</select>
 <button id="explain" title="How to read the chart">${icon("book")}</button></div>
 <div id="legend" style="display:none"></div><div id="gap"></div><canvas id="graph" aria-label="Cumulative efficiency lead by equal work allowance"></canvas>
 <p id="caption">Cumulative allowance per agent · estimated work units</p></section>
 <section class="box"><div class="heading"><h2>${icon("activity")} Compute allocation</h2><button id="ledger" title="View full ledger">${icon("expand")}</button></div>
 <div id="bars"></div><div class="key"><span>Solving</span><span>Optimization</span><span>Unused</span></div></section>`;
  $("footer").outerHTML =
    `<section id="decisions" class="box"><div class="heading"><h2>${icon("branch")} Self-Improver decisions</h2><button id="all">View all</button></div><div id="log"></div></section>
 <footer><button id="classic">01 · Maze Intelligence</button><button id="benchmark">${icon("flask")} Paired trials</button><button id="method2">Methodology</button><button id="startOver">Replay from maze 1</button></footer>`;
  let c = { ...Race.base },
    frames = [],
    engine,
    local,
    running = true,
    loading = false,
    elapsed = 0,
    lastPaint = 0,
    hoverIndex = -1,
    trialReport = null;
  const current = () => frames.at(-1),
    reference = () => [1, 2, 0][$("#ref").selectedIndex],
    num = (n) => n.toLocaleString("en-US"),
    pct = (n) => (n * 100).toFixed(1) + "%",
    signed = (n) => (n > 0 ? "+" : "") + n.toFixed(2);
  function button() {
    $(".race main").classList.toggle("initializing", !frames.length);

    $("#play").innerHTML =
      icon(running ? "pause" : "play") +
      (running ? "Pause" : frames.length === c.length ? "Replay" : "Play");
    $("#nextRound").disabled = $("#finish").disabled =
      loading || frames.length >= c.length;
  }
  function stopRace() {
    running = false;
    button();
  }
  function popup(title, text, wide) {
    stopRace();
    modal(title, text, wide);
  }
  function createCards() {
    cards();
    $$(".card").forEach((el, i) => {
      el.querySelector("small").textContent = [
        c.fair ? "A* · Local map" : "A* · Full-map reference",
        "Fixed Q-learning",
        "Fixed search schedule",
        c.recursive
          ? c.adaptive
            ? "Adaptive rule search"
            : "Scheduled rule search"
          : c.adaptive
            ? "Adaptive timing only"
            : "Fixed search schedule",
      ][i];
      el.querySelector(".inspect").innerHTML = icon("brain") + " Inspect agent";
      el.querySelectorAll("button,canvas").forEach(
        (b) => (b.onclick = () => inspectRace(i)),
      );
    });
  }
  function receive(batch) {
    loading = false;
    if (batch.error) {
      stopRace();
      $("#live").textContent = batch.error;
      return;
    }
    frames.push(...batch);
    elapsed = 0;
    if (frames.length === c.length) running = false;
    updateRace();
  }
  function request(count = 1, init = false) {
    if (loading || frames.length === c.length) return;
    loading = true;
    button();
    if (engine)
      engine.postMessage({
        race: true,
        count,
        config: init ? c : null,
        stopAtEdit: !init && Insights.halt(),
      });
    else {
      let result = [];
      for (let i = 0; i < count; i++) {
        let f = local.step();
        if (f) result.push(f);
        if (!init && Insights.halt() && f?.rows[3].decision.accepted) break;
      }
      receive(result);
    }
  }
  function launchRace(warm = 1, auto = true) {
    dlg.close();
    Insights.reset(c);
    engine?.terminate();
    frames = [];
    loading = false;
    running = auto;
    hoverIndex = -1;
    trialReport = null;
    if (location.protocol != "file:") {
      engine = new Worker("runner.js");
      engine.onmessage = (e) => receive(e.data);
      engine.onerror = () => {
        loading = false;
        stopRace();
        $("#live").textContent = "Worker failed to start";
      };
    } else local = new Race.Competition(c);
    $("#live").textContent = "Running matched mazes…";
    $("#cap").innerHTML = "Budget <b>" + num(c.budget) + "</b> / maze";
    $("#new").innerHTML = icon("shuffle") + " Seed " + c.seed;
    $("#new").title = "Randomize seed";
    createCards();
    request(warm, true);
  }
  function drawPaths(f, progress) {
    f.rows.forEach((r, i) => {
      const path = r.path.slice(
        0,
        1 + Math.floor((r.path.length - 1) * progress),
      );
      const vis = {};
      for (let j of path) vis[j] = (vis[j] || 0) + 1;
      const u = (r.path.length - 1) * progress,
        frac = u - Math.floor(u),
        p = path.at(-1),
        q = r.path[path.length] ?? p,
        n = f.m.n;
      draw($$(".card canvas")[i], f.m, { i: p, path, vis }, i, "", [
        (p % n) * (1 - frac) + (q % n) * frac + 0.5,
        Math.floor(p / n) * (1 - frac) + Math.floor(q / n) * frac + 0.5,
      ]);
    });
  }
  function animate(now) {
    const dt = Math.min(150, now - lastPaint);
    if (dt >= 30) {
      lastPaint = now;
      if (current() && running && !loading && !document.hidden) {
        elapsed += dt * parseFloat($("#rate").value);
        if (elapsed >= 2800) request();
        else if (
          elapsed <= 2100 &&
          !matchMedia("(prefers-reduced-motion: reduce)").matches
        )
          drawPaths(current(), Math.min(1, 0.15 + elapsed / 2200));
      }
    }
    requestAnimationFrame(animate);
  }
  function updateRace() {
    const f = current();
    button();
    if (!f) return;
    $("#live").innerHTML =
      "Maze <b>" +
      f.round +
      " / " +
      c.length +
      "</b> " +
      f.family +
      " <b>" +
      f.m.n +
      " × " +
      f.m.n +
      "</b>";
    $$(".card").forEach((el, i) => {
      const r = f.rows[i];
      el.querySelector(".stats").innerHTML = [
        "Best steps",
        "Efficiency",
        "Work used",
      ]
        .map(
          (k, j) =>
            "<span>" +
            k +
            "<b>" +
            [r.best ? r.path.length - 1 : "Failed", pct(r.best), num(r.work)][
              j
            ] +
            "</b></span>",
        )
        .join("");
      el.querySelector(".stats").title =
        "Best completed path on this maze · " +
        r.steps +
        " steps across " +
        r.tries +
        " attempts";
    });
    drawPaths(
      f,
      running && !matchMedia("(prefers-reduced-motion: reduce)").matches
        ? Math.min(1, 0.15 + elapsed / 2200)
        : 1,
    );
    plot();
    $("#bars").innerHTML = f.rows
      .map(
        (r, i) =>
          '<button class="allocation" data-agent="' +
          i +
          '" style="--c:' +
          palette()[i] +
          '"><div>' +
          names[i].slice(4) +
          "<b>" +
          num(r.spent) +
          " <small> / " +
          num(f.allowance) +
          '</small></b></div><div class="meter"><span style="width:' +
          (100 * (r.spent - r.overhead)) / f.allowance +
          '%"></span><span style="width:' +
          (100 * r.overhead) / f.allowance +
          '%"></span></div></button>',
      )
      .join("");
    $$("[data-agent]").forEach(
      (b) => (b.onclick = () => inspectRace(+b.dataset.agent)),
    );
    showLog($("#log"), false);
    Insights.update();
  }
  function showLog(el, all) {
    let list = frames.slice().reverse();
    if (!all)
      list = list.filter((f, i) => !i || f.rows[3].decision.work).slice(0, 4);
    el.innerHTML = list
      .map((f) => {
        let d = f.rows[3].decision;
        return (
          '<button class="event" data-round="' +
          f.round +
          '"><b>Maze ' +
          f.round +
          "</b><em>" +
          d.reason +
          "</em> " +
          (d.work
            ? num(d.work) +
              " units · " +
              (d.after
                ? d.before.check.value === d.after.check.value
                  ? "same validation score · " +
                    (d.before.work === d.after.work
                      ? "equal cost"
                      : num(Math.abs(d.before.work - d.after.work)) +
                        (d.before.work > d.after.work
                          ? " fewer units"
                          : " more units"))
                  : "validation Δ " +
                    signed(100 * (d.after.check.value - d.before.check.value)) +
                    " pp"
                : "gain " + pct(d.gain))
            : "0 trial units") +
          icon("right") +
          "</button>"
        );
      })
      .join("");
    el.querySelectorAll("button").forEach(
      (b) => (b.onclick = () => decision(frames[+b.dataset.round - 1])),
    );
  }
  function decision(f) {
    const d = f.rows[3].decision;
    popup(
      "Maze " + f.round + " · " + d.reason,
      "<p>Optimization used " +
        num(d.work) +
        " of " +
        num(c.budget) +
        " work units. The decision signal was " +
        d.need.toFixed(3) +
        (c.adaptive
          ? ". Trials require a signal of at least 0.53 and a two-maze gap.</p>"
          : ". Fixed scheduling is active.</p>") +
        (d.after
          ? "<h3>Proposed change</h3>" +
            changes(d.before.rule, d.after.rule) +
            "<p>Validation efficiency " +
            pct(d.before.check.value) +
            " → " +
            pct(d.after.check.value) +
            ". Trial cost " +
            num(d.before.work) +
            " → " +
            num(d.after.work) +
            " units. Cost-adjusted scores " +
            d.before.utility.toFixed(4) +
            " → " +
            d.after.utility.toFixed(4) +
            ".</p>"
          : "") +
        (d.old
          ? "<h3>Learning strategy</h3>" + changes(d.old, f.rows[3].l)
          : "") +
        "<details><summary>All measurements</summary>" +
        raw(d) +
        "</details>",
    );
  }
  function inspectRace(i) {
    const f = current();
    if (!f) return;
    let a = f.rows[i];
    popup(
      names[i] + " · Maze " + f.round,
      "<p>" +
        a.decision.reason +
        ". " +
        a.tries +
        " attempts, " +
        num(a.steps) +
        " moves. " +
        (a.best
          ? "Best path shown."
          : "No solution within the allowance. Longest attempt shown.") +
        '</p><canvas class="maze"></canvas><p>' +
        a.wins +
        " / " +
        f.round +
        " mazes solved · " +
        a.total.toFixed(3) +
        " cumulative points · " +
        num(a.overhead) +
        " optimization units.</p>" +
        (i
          ? "<p>" +
            num(a.states) +
            " learned feature states · " +
            a.archive.length +
            " archived strategies.</p>" +
            raw({
              learning: a.l,
              ...(i >= 2 ? { search: a.rule, archive: a.archive } : {}),
            })
          : "<p>Each search expansion costs three units and each move costs one.</p>"),
    );
    draw(
      $("article canvas"),
      f.m,
      { path: a.path, i: a.path.at(-1), vis: {} },
      i,
    );
  }
  function plot() {
    if (!current()) return;
    const ref = reference(),
      v = Race.gaps(frames, ref),
      cross = Race.crossing(v),
      end = v.at(-1);
    const cv = $("#graph"),
      g = setup(cv),
      w = cv.clientWidth,
      h = cv.clientHeight,
      mid = h / 2 - 6,
      scale = Math.max(0.25, ...v.map(Math.abs)),
      x = (j) => 54 + ((w - 76) * j) / v.length,
      y = (z) => mid - ((mid - 24) * z) / scale;
    const green = palette()[3],
      red = document.body.classList.contains("light") ? "#ba315e" : "#ff8196";
    $("#quickGap").textContent = signed(end) + " pts vs " + names[ref].slice(4);
    $("#quickGap").style.color = end < 0 ? red : green;
    $("#gap").innerHTML =
      '<b style="color:' +
      (end < 0 ? red : green) +
      '">' +
      signed(end) +
      " pts</b> " +
      (cross
        ? "First recovery at " + fmt(cross * c.budget) + " units"
        : v.some((z) => z < -1e-9)
          ? "No recovery yet"
          : v.every((z) => Math.abs(z) < 1e-9)
            ? "Tied so far"
            : "Never behind");
    g.font = "11px monospace";
    g.textAlign = "right";
    for (let z of [scale, scale / 2, 0, -scale / 2, -scale]) {
      g.fillStyle = z ? "#8697ae30" : "#8897b1";
      g.fillRect(54, y(z), w - 72, 1);
      g.fillStyle = "#8b9cb7";
      g.fillText(signed(z), 47, y(z) + 3);
    }
    g.textAlign = "center";
    const step = Math.max(1, Math.ceil(v.length / (w / 85)));
    for (let j = 0; j <= v.length; j += step)
      g.fillText(fmt(c.budget * j), x(j), h - 9);
    for (let f of frames)
      if (f.round > 1 && frames[f.round - 2].level !== f.level) {
        g.fillStyle = "#8a95b353";
        g.fillRect(x(f.round - 1), 14, 1, h - 44);
      }
    for (let [top, col] of [
      [true, green],
      [false, red],
    ]) {
      g.save();
      g.beginPath();
      g.rect(50, top ? 0 : mid, w, top ? mid : h);
      g.clip();
      g.beginPath();
      g.moveTo(x(0), mid);
      v.forEach((z, i) => g.lineTo(x(i + 1), y(z)));
      g.strokeStyle = col;
      g.lineWidth = 2.5;
      g.stroke();
      g.lineTo(x(v.length), mid);
      g.fillStyle = col + "22";
      g.fill();
      g.restore();
    }
    if (cross) {
      g.fillStyle = green;
      g.beginPath();
      g.arc(x(cross), y(v[cross - 1]), 5, 0, 7);
      g.fill();
    }
    if (hoverIndex > 0 && hoverIndex <= v.length) {
      let px = x(hoverIndex);
      g.fillStyle = "#8899ab";
      g.fillRect(px, 13, 1, h - 37);
      let left = clamp(px - 95, 0, w - 190);
      g.fillStyle = "#152034";
      g.fillRect(left, 8, 190, 40);
      g.fillStyle = "white";
      g.fillText(
        "Maze " + hoverIndex + " · " + num(hoverIndex * c.budget) + " units",
        left + 95,
        24,
      );
      g.fillText(
        "Lead " + signed(v[hoverIndex - 1]) + " points",
        left + 95,
        40,
      );
    }
  }
  $("#graph").onpointermove = (e) => {
    hoverIndex = Math.round(
      ((e.offsetX - 54) / ($("#graph").clientWidth - 76)) * frames.length,
    );
    plot();
  };
  $("#graph").onpointerleave = () => {
    hoverIndex = -1;
    plot();
  };
  $("#ref").onchange = () => {
    Insights.setBaseline(reference());
    plot();
  };
  on("quickGap", () => $("#lower").scrollIntoView({ block: "center" }));
  on("play", () => {
    if (frames.length === c.length) return launchRace();
    running = !running;
    button();
    if (!running && current()) drawPaths(current(), 1);
  });
  on("nextRound", () => {
    stopRace();
    request();
  });
  on("finish", () => {
    stopRace();
    $("#live").textContent = "Running remaining mazes…";
    request(c.length - frames.length);
  });
  on("reset", () => launchRace(1, false));
  on("startOver", () => launchRace());
  on("new", () => {
    c.seed = randomSeed();
    launchRace();
  });
  on("theme", () => {
    document.body.classList.toggle("light");
    createCards();
    updateRace();
  });
  on("all", () => {
    popup("Self-Improver decisions", '<div id="historyList"></div>');
    showLog($("#historyList"), true);
  });
  on("classic", () => chooseExperiment(0));
  function settingsRace() {
    popup(
      "Race settings",
      `<form><label>Seed<input required type="number" id="s" min="0" max="9999999" value="${c.seed}"></label>
 <label>Work per maze<select id="budget">${options([4000, 8000, 16000, 32000])}</select></label>
 <label>Mazes<select id="length">${options([16, 48, 100, 200])}</select></label>
 ${["memory", "adaptive", "recursive"].map((k, i) => "<label>" + ["Carry Q-values and strategy archive", "Adaptive trial timing", "Self-modifying search"][i] + '<input id="' + k + '" type="checkbox" ' + (c[k] ? "checked" : "") + "></label>").join("")}
 <p>All agents receive the same cap on each maze. Disable self-modification to isolate adaptive timing. Disable both timing and self-modification to reproduce the Strategist. Turning memory off clears Q-values between mazes and disables recall. Strategies and search rules remain.</p>
 <button class="primary">Start fresh race</button></form>`,
    );
    $("#budget").value = c.budget;
    $("#length").value = c.length;
    $("form").onsubmit = (e) => {
      e.preventDefault();
      c = {
        fair: c.fair,
        seed: +$("#s").value,
        budget: +$("#budget").value,
        length: +$("#length").value,
        memory: $("#memory").checked,
        adaptive: $("#adaptive").checked,
        recursive: $("#recursive").checked,
      };
      launchRace();
    };
  }
  on("settings", settingsRace);
  on("cap", settingsRace);
  on("ledger", () =>
    popup(
      "Work and results",
      "<p>Totals through maze " +
        frames.length +
        ". Unused units expire after each maze.</p>" +
        raw(
          current().rows.map((r, i) => ({
            agent: names[i],
            solved: r.wins,
            points: r.total,
            solving: r.spent - r.overhead,
            optimization: r.overhead,
            unused: current().allowance - r.spent,
          })),
        ),
    ),
  );
  const explain =
    "<h3>How to read the break-even chart</h3><p>Each maze earns optimal cost divided by the best completed path cost, or zero on failure. The chart subtracts the comparison agent’s cumulative points from the Self-Improver’s. Green means ahead, pink means behind. The marker is the first return to zero or above after a deficit. A later reversal is possible.</p><p>The horizontal axis shows equal available work, including unused allowance. Vertical lines mark harder stages. The bars show actual estimated consumption. A crossover on one seed is descriptive evidence only.</p>";
  on("explain", () => popup("RSI break-even", explain));
  const methods = () =>
    popup(
      "Compute Race · Methodology",
      explain +
        `<h3>One budget per agent</h3><p>Each stage brings a fresh series of 9×9 rooms, 15×15 and 21×21 mazes with loops, then 31×31 weighted terrain. Every agent faces the same maze and allowance. A* learns its map as it travels in equal information mode. Full-map mode gives it privileged access. It pays three units per expansion and one per move. A learning move costs five. Learners may retry within the cap. Optimization runs before solving and each search arm pays 64 units plus all its learning moves. Units approximate effort and do not measure hardware time.</p>
 <h3>Adaptive search</h3><p>The Strategist tests a strategy every fourth interval. The Self-Improver uses recent scores, trial costs, gains and time since the last trial to decide whether to spend. Both keep up to six strategies ranked by training gain. A rule may change the mutation range, which parameters it targets, how it combines archived strategies with mutations, and the size of its own edits.</p>
 <p>Two search arms each test the incumbent strategy and one mutant on the same two small mazes, then validate the selected strategy on two fresh mazes. Each maze gets two attempts. Validation efficiency minus 0.1 times the fraction of the arm budget used determines utility. The edited rule must improve utility without lowering mean validation or losing more than 0.10 on either task. Rejected trials still cost work. This tests one search round, with a fixed evaluator and limited expressions.</p>`,
    );
  on("method", methods);
  on("method2", methods);
  on("learn", () =>
    popup(
      "Watching the race",
      "<p>The opening demonstration computes 26 mazes on seed 188. Each animation replays the best path or the longest failed attempt. Stats show the completed maze. The gold diamond is the goal. An optimal path may include more steps to avoid costly terrain.</p><p>Reset to start at maze one. Use the double arrow to finish the course, then switch comparison agents. Select a decision to inspect the measured change. Race settings let you turn off memory or self-modification.</p>" +
        explain,
    ),
  );
  on("export", () => {
    stopRace();
    jsonFile("compute-race", { version: 3, config: c, frames, trialReport });
  });
  window.onresize = () => {
    wave();
    updateRace();
  };
  wave();
  Insights.mount({
    race: true,
    config: () => c,
    ready: () => !!current(),
    done: () => frames.length === c.length,
    pause: stopRace,
    resume: () => {
      running = true;
      button();
    },
    setFair: (fair) => {
      c = { ...c, fair };
      launchRace();
    },
    restart: (fresh) => {
      if (fresh) c = { ...c, seed: randomSeed() };
      launchRace();
    },
    setRef: (i) => {
      $("#ref").selectedIndex = [1, 2, 0].indexOf(i);
      plot();
    },
    inspect: inspectRace,
    detail: decision,
    agents: () => current().rows,
    count: () => frames.length,
    rows: () => Measures.raceRows(frames),
    events: () => frames.filter((f) => f.rows[3].decision.after),
  });
  launchRace(26);
  requestAnimationFrame(animate);
  let trialWorker = null;
  dlg.addEventListener("close", () => {
    trialWorker?.terminate();
    trialWorker = null;
  });
  on("benchmark", () => {
    popup(
      "Paired trials",
      '<p>Repeat the full course on independent seed settings. All four agents share each course. The result compares the Self-Improver’s final mean efficiency with the selected baseline.</p><label>Seeds<select id="repeats">' +
        options([5, 10, 30]) +
        '</select></label><label>Compare with<select id="control">' +
        options(["Learner", "Strategist", "Planner"]) +
        "</select></label>" +
        btn("beginTrials", "Run trials") +
        '<div id="trialResult"></div>',
    );
    $("#control").selectedIndex = $("#ref").selectedIndex;
    on("beginTrials", () => {
      const count = +$("#repeats").value,
        ref = [1, 2, 0][$("#control").selectedIndex],
        results = [];
      const output = $("#trialResult");
      $("#beginTrials").disabled =
        $("#control").disabled =
        $("#repeats").disabled =
          true;
      if (location.protocol != "file:") trialWorker = new Worker("runner.js");
      function runOne() {
        if (!output.isConnected || !dlg.open) return;
        const config = { ...c, seed: c.seed + results.length * 307 };
        output.textContent =
          "Running seed " +
          (results.length + 1) +
          " of " +
          count +
          "… Close to cancel.";
        function result(batch) {
          if (batch.error) {
            output.textContent = batch.error;
            return;
          }
          const values = Race.gaps(batch, ref);
          results.push({
            seed: config.seed,
            delta: values.at(-1) / c.length,
            recovery: Race.crossing(values),
            agents: batch.at(-1).rows.map((r) => ({
              points: r.total,
              solved: r.wins,
              work: r.spent,
              optimization: r.overhead,
            })),
          });
          if (results.length < count) {
            runOne();
            return;
          }
          trialWorker?.terminate();
          trialWorker = null;
          const r = rng(c.seed),
            d = mean(results.map((x) => x.delta)),
            boot = Array.from({ length: 2000 }, () =>
              mean(results.map(() => results[Math.floor(r() * count)].delta)),
            ).sort((a, b) => a - b);
          trialReport = {
            config: c,
            baseline: names[ref],
            mean: d,
            interval: [boot[50], boot[1949]],
            results,
          };
          output.innerHTML =
            "<h3>" +
            signed(100 * d) +
            " pp vs " +
            names[ref] +
            "</h3><p>95% paired bootstrap interval [" +
            trialReport.interval.map((x) => signed(100 * x)).join(", ") +
            "] pp. " +
            results.filter((x) => x.delta > 1e-9).length +
            " of " +
            count +
            " finishes ahead. Small samples are exploratory.</p>" +
            btn("trialSave", "Save results") +
            "<details><summary>Raw results</summary>" +
            raw(results) +
            "</details>";
          on("trialSave", () => jsonFile("paired-trials", trialReport));
        }
        if (trialWorker) {
          trialWorker.onmessage = (e) => result(e.data);
          trialWorker.postMessage({ race: true, config, count: c.length });
        } else
          setTimeout(() => {
            let run = new Race.Competition(config);
            result(Array.from({ length: c.length }, () => run.step()));
          }, 10);
      }
      runOne();
    });
  });
}
