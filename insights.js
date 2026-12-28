// Shared instruments. The UI reads recorded observations and never drives selection.
const Insights = (() => {
  const number = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 1 }),
    percent = (v) => (100 * v).toFixed(1) + "%",
    sign = (v) => (v > 0 ? "+" : "") + v.toFixed(2),
    label = (i) => names[i].slice(4);
  const differences = (a, b) =>
    Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  const pretty = (v) =>
    Array.isArray(v)
      ? "[" + v.map(pretty).join(", ") + "]"
      : typeof v === "number"
        ? +v.toFixed(5)
        : v;
  let lastNotice,
    S,
    editList = [],
    seen = -1,
    verified = null,
    verifier,
    target = 0.75,
    baseline = 1,
    hasEnded = false;
  const countLabel = () => (S.race ? "maze" : "episode");
  const where = (e) => (S.race ? "Maze " : "Generation ") + e.index;
  const activeFair = () => S.config().fair || S.config().family === "Partial";
  function mount(s) {
    S = s;
    $(".tools").insertAdjacentHTML(
      "afterend",
      `<section class="insight-tools">
 <button id="information" title="Choose what the Planner can observe"></button>
 <button id="spot" aria-live="polite"></button>
 <label class="autoStop"><input type="checkbox" id="haltEdit">Pause on adoption</label>
 <button id="analysis">${icon("chart")} Analysis</button>
 </section><section id="conclusion" class="box" hidden></section>`,
    );
    document.body.insertAdjacentHTML(
      "beforeend",
      '<aside id="noticeEdit" class="box" hidden><button id="dismissEdit" aria-label="Dismiss discovery">✕</button><button id="openEdit"></button></aside>',
    );
    on("dismissEdit", () => ($("#noticeEdit").hidden = true));
    dlg.addEventListener("open", () => ($("#noticeEdit").hidden = true));
    $("#lower").insertAdjacentHTML(
      "afterend",
      '<button id="deepDive" class="outline">' +
        icon("chart") +
        " Break-even & compute analysis " +
        icon("right") +
        "</button>",
    );
    on("information", information);
    on("analysis", () => analysis());
    on("deepDive", () => analysis());
    on("spot", () => {
      if (editList.length) spotlight(editList.at(-1));
      else architecture(3);
    });
    dlg.addEventListener("close", () => {
      verifier?.terminate();
      verifier = null;
    });
  }
  function reset(config = S.config()) {
    $("#noticeEdit").hidden = true;
    clearTimeout(lastNotice);
    seen = -1;
    editList = [];
    hasEnded = false;
    verified = null;
    $("#conclusion").hidden = true;
    $("#information").innerHTML =
      icon("a0") +
      (config.fair || config.family === "Partial"
        ? "Equal information"
        : "Planner · full map") +
      icon("down");
    $("#spot").classList.remove("wonEdit");
    $("#spot").onclick = () => {
      if (S.ready()) architecture(3);
    };
    $("#spot").innerHTML =
      "<span>Discovery spotlight</span> Waiting for a rule trial";
  }
  function halt() {
    return !!$("#haltEdit")?.checked;
  }
  function information() {
    if (!S.ready()) return;
    S.pause();
    modal(
      "What can the Planner see?",
      `<p>The maze stays visible to you. This setting controls the observations agents receive. Changing modes starts a fresh run with the same seed.</p>
 <button class="experiment-choice" id="equalInfo" aria-current="${activeFair()}"><span class="avatar">${icon("a0")}</span><span><strong>Equal information</strong><small>Each agent sees its location, the goal, legal exits and the cost of entering its current cell. The Planner maps passages as it moves and replans at each new frontier.</small></span>${activeFair() ? "<em>Current</em>" : icon("right")}</button>
 <button class="experiment-choice" id="fullInfo" aria-current="${!activeFair()}"><span class="avatar">${icon("expand")}</span><span><strong>Full-map reference</strong><small>Only the Planner sees all walls and terrain before moving. Learners retain local observations.</small></span>${!activeFair() ? "<em>Current</em>" : icon("right")}</button>
 <p>${S.config().family === "Partial" ? "The Partial family requires equal information. Select another family in settings to enable the full map." : "Equal observations still allow different algorithms, memory and work costs."}</p>`,
    );
    $("#fullInfo").disabled = S.config().family === "Partial";
    for (let [id, fair] of [
      ["equalInfo", true],
      ["fullInfo", false],
    ])
      on(id, () => {
        if (fair === !!activeFair()) dlg.close();
        else S.setFair(fair);
      });
  }
  function normal(e) {
    if (S.race) {
      let d = e.rows[3].decision;
      return {
        index: e.round,
        raw: e,
        accepted: d.accepted,
        prev: d.before.rule,
        next: d.after.rule,
        a: d.before.check.value,
        b: d.after.check.value,
        wa: d.before.work,
        wb: d.after.work,
        n: d.after.check.scores.length,
      };
    }
    let w = charge(S.config(), S.config().pop * 2 + S.config().validation).work;
    return {
      index: e.gen,
      raw: e,
      accepted: e.accepted,
      prev: e.prev,
      next: e.n,
      a: e.before.fitness,
      b: e.after.fitness,
      wa: w,
      wb: w,
      n: e.after.scores.length,
    };
  }
  function evidence(e) {
    return e.a === e.b
      ? e.wa === e.wb
        ? "Equal score and cost"
        : number(Math.abs(e.wa - e.wb)) +
          (e.wb < e.wa ? " fewer" : " more") +
          " units at equal score"
      : sign((e.b - e.a) * 100) + " pp on validation";
  }
  function announce(e) {
    const card = $("#noticeEdit");
    card.hidden = false;
    const diff = differences(e.prev, e.next);
    $("#openEdit").innerHTML =
      "<em>" +
      icon("a3") +
      " Rule adopted · " +
      where(e) +
      "</em><strong>" +
      diff
        .map(
          (k) =>
            k[0].toUpperCase() +
            k.slice(1) +
            " · " +
            pretty(e.prev[k]) +
            " → " +
            pretty(e.next[k]),
        )
        .join("<br>") +
      "</strong><small>" +
      evidence(e) +
      "</small><span>Inspect comparison " +
      icon("right") +
      "</span>";
    on("openEdit", () => {
      card.hidden = true;
      spotlight(e);
    });
    clearTimeout(lastNotice);
    lastNotice = setTimeout(() => {
      card.hidden = true;
    }, 6000);
  }
  function spotlight(e) {
    S.pause();
    let changes = differences(e.prev, e.next);
    modal(
      "Discovery spotlight",
      `<div class="spotHead">${icon("a3")} ${where(e)} · ${e.accepted ? "Self-modification accepted" : "Proposal rejected"}</div>
 <div class="compareEdit"><b>Rule</b><b>Original</b><b>Proposed</b>${changes.map((k) => "<span>" + k + "</span><code>" + pretty(e.prev[k]) + "</code><code>" + pretty(e.next[k]) + "</code>").join("")}</div>
 <p>${S.race ? "The search rule controls how new learning strategies are proposed." : "Each pair gives the intercept and history coefficient of a bounded rule."} ${e.accepted ? "The new rule now drives subsequent proposals." : "The existing rule stayed active."}</p>
 <div id="reveal">${[
   ["Validation efficiency", e.a, e.b, percent],
   ["Work per arm", e.wa, e.wb, number],
 ]
   .map(
     ([k, a, b, fmt]) =>
       '<div class="evidence"><strong>' +
       k +
       "</strong>" +
       [a, b]
         .map(
           (v, j) =>
             "<div><small>" +
             (j ? "Proposed" : "Original") +
             '</small><span><i style="width:' +
             (100 * v) / Math.max(a, b, 0.000001) +
             '%"></i></span><b>' +
             fmt(v) +
             "</b></div>",
         )
         .join("") +
       "</div>",
   )
   .join("")}</div>
 <p><em>${evidence(e)}</em> across ${e.n} paired validation mazes. Both arms cost ${number(e.wa + e.wb)} ${S.race ? "estimated" : "reserved"} units combined. This comparison describes the trial alone.</p>
 <div class="row">${btn("revealAgain", "Replay comparison") + btn("rawEdit", "Inspect trial")}<button class="primary" id="proceed">${S.done() ? "View results" : "Continue"}</button></div>
 <details><summary>All rule trials (${editList.length})</summary>${editList
   .slice()
   .reverse()
   .map(
     (t) =>
       '<button class="event" data-spot="' +
       t.index +
       '">' +
       where(t) +
       " · " +
       (t.accepted ? "Accepted" : "Rejected") +
       " · " +
       evidence(t) +
       "</button>",
   )
   .join("")}</details>`,
    );
    function replay() {
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
        $$("#reveal i").forEach((el, j) =>
          el.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
            duration: 580,
            delay: (j % 2) * 460,
            fill: "backwards",
          }),
        );
    }
    replay();
    on("revealAgain", replay);
    $$("[data-spot]").forEach(
      (b) =>
        (b.onclick = () =>
          spotlight(editList.find((t) => t.index === +b.dataset.spot))),
    );
    on("rawEdit", () => S.detail(e.raw));
    on("proceed", () => {
      dlg.close();
      if (S.done()) $("#conclusion").scrollIntoView({ block: "center" });
      else S.resume();
    });
  }
  function qInfo(a) {
    const q = a.lastQ;
    if (!q) return "";
    return (
      '<div class="qInfo"><h3>Last policy update</h3><p>' +
      q.action +
      " · " +
      (q.exploring ? "Exploration" : "Exploitation") +
      " · reward " +
      sign(q.reward) +
      "</p><b>Q " +
      q.prior.toFixed(4) +
      " → " +
      q.current.toFixed(4) +
      "</b><p>The new estimate combines the previous value with the observed reward and expected future return." +
      (S.race
        ? " This is the last training move and can differ from the best route replay."
        : "") +
      "</p></div>"
    );
  }
  function architecture(i) {
    S.pause();
    const a = S.agents()[i],
      p = a.plan,
      fields =
        i === 0
          ? {
              expansions: p?.expansions ?? p?.order.length ?? a.expansions,
              replans: p?.replans ?? a.replans ?? 0,
            }
          : a.l;
    modal(
      label(i) + " · How it changes",
      [
        "Search chooses a route from known passages. In equal information mode, each newly visited cell reveals exits. The search algorithm stays fixed.",
        "Each move updates a policy value. The learning rule stays fixed.",
        "A fixed optimizer tests candidate learning strategies. A winning strategy changes future policy updates.",
        "The policy learns from moves. A search rule proposes strategy changes. A second comparison can replace the search rule itself.",
      ][i] +
        (i === 3 && !S.config().recursive
          ? "<p>Self-modification is disabled in this run.</p>"
          : "") +
        qInfo(a) +
        "<h3>" +
        (i ? "Current learning strategy" : "Search activity") +
        "</h3>" +
        raw(fields) +
        (i >= 2
          ? "<h3>Search rule</h3>" +
            raw(a.rule ?? (i === 3 ? R.M : { ...original, scale: [1, 0] }))
          : "") +
        btn("toBrain", "Inspect " + label(i)) +
        (i === 3 && editList.length ? btn("toSpot", "Latest rule trial") : ""),
    );
    on("toBrain", () => {
      dlg.close();
      S.inspect(i);
    });
    if ($("#toSpot")) on("toSpot", () => spotlight(editList.at(-1)));
  }
  function nodeBar(el, i, a, adopted) {
    let b = el.querySelector(".circuit");
    if (!b) {
      b = document.createElement("button");
      b.className = "circuit";
      b.onclick = () => architecture(i);
      b.setAttribute("aria-label", "Learning activity for " + label(i));
      el.querySelector(".stats").after(b);
    }
    let p = a.plan,
      n = i
        ? a.updates || 0
        : (p?.expansions ?? p?.order.length ?? a.expansions ?? 0);
    const sequence =
      i === 0
        ? ["Map", "Search", "Move"]
        : ["Policy", "Learn", "Search", "Edit"].slice(0, i + 1);
    const trials = S.race ? a.decision.work > 0 : !!a.pop;
    const values = [
      n,
      JSON.stringify(a.l),
      S.race
        ? trials
          ? S.count()
          : 0
        : a.pop
          ? Math.floor(S.count() / S.config().epochs)
          : 0,
      adopted,
    ];
    if (!b.children.length)
      b.innerHTML =
        "<div>" +
        sequence.map((k, j) => "<span>" + k + "</span>").join("<i>→</i>") +
        (i === 3 ? '<i class="loopArrow">↶</i>' : "") +
        "</div><small></small>";
    const nodes = b.querySelectorAll("span");
    nodes.forEach((node, j) => {
      let v = i ? values[j] : n;
      let changed = node.dataset.v != null && node.dataset.v !== String(v);
      if (i === 3 && j === 3)
        node.classList.toggle("off", !S.config().recursive);
      if (
        changed &&
        (j !== 2 || trials || i === 0) &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        node.animate(
          [
            { background: palette()[i], color: "#07101b" },
            { background: "transparent", color: palette()[i] },
          ],
          { duration: j === 0 ? 260 : 1200 },
        );
      node.dataset.v = String(v);
    });
    if (i === 3 && b.dataset.edits !== String(adopted)) {
      if (
        b.dataset.edits !== undefined &&
        adopted > +b.dataset.edits &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        b.querySelector(".loopArrow").animate(
          [{ transform: "rotate(0)" }, { transform: "rotate(-360deg)" }],
          900,
        );
        [...nodes]
          .reverse()
          .forEach((node, k) =>
            node.animate(
              [
                { boxShadow: "0 0 12px " + palette()[3], color: palette()[3] },
                { boxShadow: "0 0 0px transparent" },
              ],
              { duration: 950, delay: k * 230 },
            ),
          );
      }
      b.dataset.edits = adopted;
    }
    if (i === 0) {
      el.querySelector(".row small").textContent =
        (S.race ? "A*" : S.config().planner) +
        " · " +
        (activeFair() ? "Local map" : "Full-map reference");
    }
    let detail =
      i === 0
        ? number(n) +
          " expansions · " +
          number(p?.replans ?? a.replans ?? 0) +
          " replans"
        : number(n) + " Q updates";

    if (i === 2)
      detail +=
        " · " + (S.race ? (trials ? "Trial run" : "No trial") : "Fixed search");
    if (i === 3)
      detail += " · " + adopted + (adopted === 1 ? " edit" : " edits");
    if (i === 1 && a.lastQ) detail += " · Q " + sign(a.lastQ.current);
    b.querySelector("small").textContent = detail;
  }
  function update() {
    if (!S || !S.ready()) return;
    const count = S.count(),
      fresh = count !== seen;
    let adopted;
    if (fresh) {
      const all = S.events().map(normal);
      adopted =
        seen >= 0
          ? all.findLast(
              (e) =>
                e.accepted &&
                e.index >
                  (S.race ? seen : Math.floor(seen / S.config().epochs)),
            )
          : null;
      const latest = adopted || all.at(-1);

      if (latest && latest.index !== editList.at(-1)?.index) {
        const b = $("#spot");
        b.title =
          "Discovery spotlight · Inspect the previous and proposed rules";
        b.innerHTML =
          "<span>" +
          icon("a3") +
          " " +
          where(latest) +
          "</span> " +
          (latest.accepted ? "Rule adopted" : "Rule retained") +
          " · " +
          evidence(latest) +
          icon("right");
        b.onclick = () => spotlight(latest);
        b.classList.toggle("wonEdit", latest.accepted);
        if (
          latest.accepted &&
          !matchMedia("(prefers-reduced-motion: reduce)").matches
        )
          b.animate(
            [{ background: "#29dabc55" }, { background: "transparent" }],
            1500,
          );
      }
      if (!latest && !S.config().recursive)
        $("#spot").textContent = "Self-modification disabled";
      editList = all;
      seen = count;
    }
    const total = editList.filter((e) => e.accepted).length;
    S.agents().forEach((a, i) => nodeBar($$(".card")[i], i, a, total));
    if (S.done() && !hasEnded) {
      hasEnded = true;
      conclude();
    }
    if (adopted && !dlg.open) {
      if (halt()) spotlight(adopted);
      else if (!hasEnded) announce(adopted);
    }
  }
  function summary() {
    return Measures.summarize(S.rows(), baseline, target);
  }
  function verdict(m) {
    let a = m.agents[3],
      b = m.agents[m.ref],
      diff = (a.mean - b.mean) * 100;
    return (
      "<h3>" +
      (Math.abs(diff) < 1e-9
        ? "Tied with " + label(m.ref)
        : "Self-Improver finished " +
          Math.abs(diff).toFixed(2) +
          " pp " +
          (diff > 0 ? "ahead of " : "behind ") +
          label(m.ref)) +
      "</h3><p>It solved " +
      a.wins +
      " of " +
      m.n +
      " " +
      countLabel() +
      "s compared with " +
      b.wins +
      " for " +
      label(m.ref) +
      ", using " +
      number(a.work) +
      " versus " +
      number(b.work) +
      " work units. " +
      (m.first
        ? "First recovery at " + countLabel() + " " + m.first + ". "
        : m.deficit
          ? "It never recovered its deficit. "
          : "It never fell behind. ") +
      editList.filter((e) => e.accepted).length +
      " of " +
      editList.length +
      " rule edits were adopted. " +
      (m.streak >= 5
        ? "It led for the final " + m.streak + " " + countLabel() + "s. "
        : m.first && m.trace.at(-1) < 0
          ? "It lost the lead again. "
          : "") +
      "One run cannot isolate the effect of self-modification.</p>"
    );
  }
  function conclude() {
    $("#noticeEdit").hidden = true;
    const el = $("#conclusion"),
      m = summary();
    el.hidden = false;
    el.innerHTML =
      '<div class="heading"><h2>' +
      icon("chart") +
      (m.n ? "Run complete" : "Budget exhausted") +
      '</h2><button id="collapse">Hide results</button></div><div id="recap">' +
      (m.n
        ? verdict(m) + ranking(m)
        : "<p>No completed episodes within the selected budget.</p>") +
      '<div class="row">' +
      btn("again", "Run again") +
      btn("another", "New seed") +
      btn("review", "Analyze & verify") +
      btn("shareResult", "Share image") +
      btn("reportOut", "Save report") +
      "</div></div>";
    on("collapse", () => {
      let r = $("#recap");
      r.hidden = !r.hidden;
      $("#collapse").textContent = r.hidden ? "Show results" : "Hide results";
    });
    on("again", () => S.restart(false));
    on("another", () => S.restart(true));
    on("review", () => analysis());
    on("reportOut", saveReport);
    on("shareResult", shareResult);
  }
  function ranking(m) {
    return (
      '<div class="ranks">' +
      m.agents
        .map(
          (a, i) =>
            '<div style="--agent:' +
            palette()[i] +
            '"><small>' +
            label(i) +
            "</small><b>" +
            percent(a.mean) +
            "</b><small>" +
            a.wins +
            "/" +
            m.n +
            " solved · " +
            fmt(a.work) +
            " work</small></div>",
        )
        .join("") +
      "</div>"
    );
  }
  function shareResult() {
    const m = summary();
    const cv = document.createElement("canvas"),
      g = cv.getContext("2d");
    cv.width = 1500;
    cv.height = 830;
    g.fillStyle = "#090e17";
    g.fillRect(0, 0, 1500, 830);
    const write = (t, x, y, size, color = "#eff6ff") => {
      g.fillStyle = color;
      g.font = "600 " + size + "px Inter, sans-serif";
      g.fillText(t, x, y);
    };
    write(
      "RSI Playground    /    " +
        (S.race ? "Compute Race" : "Maze Intelligence"),
      60,
      76,
      38,
      colors[3],
    );
    write(
      "Seed " +
        S.config().seed +
        "    ·    " +
        m.n +
        " " +
        countLabel() +
        "s    ·    " +
        (activeFair() ? "Local observations" : "Planner with full map") +
        "    ·    Single run",
      60,
      134,
      24,
    );
    const gap = m.agents[3].mean - m.agents[baseline].mean;
    write(
      "Self-Improver vs " + label(baseline) + "     " + sign(100 * gap) + " pp",
      60,
      211,
      44,
    );
    for (let i = 0; i < 4; i++) {
      const x = 60 + i * 350;
      g.drawImage($$(".card canvas")[i], x, 256, 302, 302);
      write(label(i), x, 610, 30, colors[i]);
      write(percent(m.agents[i].mean) + " efficiency", x, 657, 24);
      write(m.agents[i].wins + " solved", x, 693, 22);
      write(number(m.agents[i].work) + " work", x, 731, 22);
    }
    write(
      "Estimated work units   ·   " +
        editList.filter((e) => e.accepted).length +
        " accepted edits   ·   " +
        (S.race
          ? number(S.config().budget) + " units per maze"
          : "Episode scoring"),
      60,
      793,
      22,
      "#abbad2",
    );
    cv.toBlob((b) => file("rsi-results.png", b));
  }
  function saveReport() {
    jsonFile("rsi-results", {
      version: 3,
      experiment: S.race ? "Compute Race" : "Maze Intelligence",
      config: S.config(),
      summary: summary(),
      edits: editList.map(({ raw, ...x }) => x),
      verification: verified,
    });
  }
  function analysis() {
    if (!S.ready()) return;
    S.pause();
    modal(
      "Break-even & compute analysis",
      `<div class="row"><label>Compare with <select id="versus">${options(["Planner", "Learner", "Strategist"])}</select></label><label>Target efficiency <select id="threshold">${options(["25%", "50%", "75%", "90%", "100%"])}</select></label></div><div id="readout"></div><section id="verifyPanel"><h3>Does the lead hold across seeds?</h3><p>Repeat fresh runs with these settings, starting from the base strategies. Check the mean efficiency gap at four fixed stages of the configured run. Incomplete stages stay unscored.</p><div class="row"><select aria-label="Number of seeds" id="sampleSize">${options(["10 seeds", "30 seeds"])}</select>${btn("verifyNow", "Verify across seeds") + btn("saveAnalysis", "Save report")}</div><div id="verifyResult"></div></section>`,
      true,
    );
    $("#versus").selectedIndex = baseline;
    $("#threshold").value = target * 100 + "%";
    $("#threshold").onchange = () => {
      target = parseInt($("#threshold").value) / 100;
      readout();
    };
    $("#versus").onchange = () => {
      baseline = $("#versus").selectedIndex;
      S.setRef?.(baseline);
      readout();
      showVerified();
      if (hasEnded) conclude();
    };
    on("saveAnalysis", saveReport);
    on("verifyNow", verify);
    readout();
    showVerified();
  }
  function readout() {
    const m = summary(),
      name = countLabel(),
      a = m.agents[3],
      b = m.agents[baseline];
    if (!m.n) {
      $("#readout").textContent =
        "Complete at least one episode to compare performance.";
      return;
    }
    const bar = (i, x, w, right, extra = "") =>
      '<div class="benchBar" style="--agent:' +
      palette()[i] +
      '"><span>' +
      label(i) +
      '</span><div><i style="width:' +
      (100 * x) / w +
      '%"></i></div><b>' +
      right +
      "</b><small>" +
      extra +
      "</small></div>";
    const top = Math.max(1, ...m.agents.map((r) => r.meanWork || 0));
    const max = Math.max(1, ...m.agents.map((r) => r.points));
    $("#readout").innerHTML = `<h3>Cumulative efficiency · ${m.n} ${name}s</h3>
 ${m.agents.map((r, i) => bar(i, r.points, max, r.points.toFixed(2) + " pts", percent(r.mean) + " mean")).join("")}
 <div class="ranks">${[
   ["Current gap", sign(a.points - b.points) + " pts"],
   [
     "First recovery",
     m.first ? name + " " + m.first : m.deficit ? "None yet" : "No deficit",
   ],
   [
     "First 5 in front",
     m.sustained ? m.sustained - 4 + "–" + m.sustained : "None yet",
   ],
   ["Current lead streak", m.streak + " " + name + "s"],
 ]
   .map(([k, v]) => "<div><small>" + k + "</small><b>" + v + "</b></div>")
   .join("")}</div>
 <canvas id="gapPlot" aria-label="Self-Improver cumulative advantage over ${label(baseline)}"></canvas>
 <p>Self-Improver minus ${label(baseline)}. Each ${name} scores optimal cost divided by ${S.race ? "best completed" : "actual"} path cost, or zero on failure. Recovery means reaching a tie or better after falling behind. A sustained lead requires five consecutive positive checkpoints.</p>
 <p><em>Compute break-even</em> ${m.cheaper ? "At " + name + " " + m.cheaper.index + ", the Self-Improver first matched or beat " + label(baseline) + "’s positive cumulative score using " + number(m.cheaper.saved) + " fewer units." : "No checkpoint yet with a matching or higher positive score at lower cumulative work."}</p>
 <h3>Work to reach ${percent(target)} efficiency</h3>
 ${m.agents.map((r, i) => bar(i, r.meanWork || 0, top, r.reached ? number(r.meanWork) : "Missed", r.reached + "/" + m.n + " reached")).join("")}
 <p>${S.race ? "Mean work within a maze up to the first qualifying solution, including trials." : "Mean work in each qualifying episode through goal arrival. Earlier training is excluded here."} Shorter is better. Misses are counted separately.</p>
 <p>${m.paired ? "On " + m.paired + " shared successes, the Self-Improver averaged " + (m.difference === 0 ? "the same work as " : number(Math.abs(m.difference)) + (m.difference < 0 ? " fewer" : " more") + " units than ") + label(baseline) + "." : "No shared successes at this threshold."}</p>
 <h3>Learning speed · first qualifying ${name}</h3>
 ${m.agents.map((r, i) => bar(i, r.first || 0, m.n, r.first ? "#" + r.first : "Missed", r.first ? number(firstCost(i, r.first)) + " total work" : "—")).join("")}
 <p>Total work includes previous training and unsuccessful attempts. This is the first observed hit, not a guarantee of future performance.</p>`;
    gapPlot(m);
    function firstCost(i, j) {
      let rows = S.rows();
      return (
        (rows[j - 2]?.[i].spent || 0) +
        rows[j - 1][i].hits.find((h) => h.value >= target).work
      );
    }
  }
  function gapPlot(m) {
    const cv = $("#gapPlot"),
      g = setup(cv),
      w = cv.clientWidth,
      h = cv.clientHeight,
      max = Math.max(0.05, ...m.trace.map(Math.abs)),
      X = (j) => 48 + (j * (w - 70)) / m.n,
      Y = (v) => h * 0.45 - ((h * 0.45 - 14) * v) / max;
    g.font = "11px monospace";
    g.fillStyle = "#8595ac";
    g.textAlign = "right";
    for (let v of [-max, 0, max]) {
      g.fillText(sign(v), 44, Y(v) + 3);
      g.fillRect(48, Y(v), w - 65, 0.6);
    }
    for (let j = 0; j <= m.n; j += Math.max(1, Math.ceil(m.n / 6)))
      g.fillText(j, X(j) + 2, h - 4);
    for (let k = 0; k < 2; k++) {
      g.save();
      g.beginPath();
      g.rect(46, k ? Y(0) : 0, w, Y(0));
      g.clip();
      g.beginPath();
      g.moveTo(X(0), Y(0));
      m.trace.forEach((v, j) => g.lineTo(X(j + 1), Y(v)));
      g.strokeStyle = k ? "#ec6c85" : palette()[3];
      g.lineWidth = 2.5;
      g.stroke();
      g.restore();
    }
    for (let [k, color] of [
      [m.first, palette()[3]],
      [m.sustained, palette()[2]],
    ])
      if (k) {
        g.fillStyle = color;
        g.beginPath();
        g.arc(X(k), Y(m.trace[k - 1]), 4, 0, 7);
        g.fill();
      }
  }
  function showVerified() {
    const out = $("#verifyResult");
    if (!verified || verified.ref !== baseline) {
      out.innerHTML = "";
      return;
    }
    const { intervals, results } = verified;
    const first = intervals.findIndex((x) => x && x.lo > 0);
    out.innerHTML =
      "<p><em>" +
      (first >= 0
        ? "First positive interval at " + (first + 1) * 25 + "% of the run."
        : "No checkpoint established a positive lead.") +
      "</em> " +
      results.length +
      " paired seeds vs " +
      label(baseline) +
      ".</p>" +
      intervals
        .map(
          (x, j) =>
            '<div class="statLine"><b>' +
            (j + 1) * 25 +
            "%</b> " +
            (x
              ? sign(x.mean * 100) +
                " pp · [" +
                sign(100 * x.lo) +
                ", " +
                sign(100 * x.hi) +
                "]"
              : "Incomplete") +
            "</div>",
        )
        .join("") +
      "<small>Paired bootstrap intervals in percentage points, adjusted for four checkpoints (2,000 resamples, 98.75% each). Small samples and repeating a test with other settings limit inference.</small>";
  }
  function verify() {
    const count = parseInt($("#sampleSize").value),
      ref = baseline,
      results = [],
      out = $("#verifyResult");
    const config = structuredClone(S.config());
    const lock = (v) => {
      $("#versus").disabled =
        $("#verifyNow").disabled =
        $("#sampleSize").disabled =
          v;
    };
    lock(true);
    if (location.protocol !== "file:") verifier = new Worker("runner.js");
    function nextSeed() {
      if (!out.isConnected || !dlg.open) return;
      const c = { ...config, seed: config.seed + 307 * results.length },
        msg = { verify: true, c, race: S.race, ref };
      out.textContent =
        "Testing paired seed " +
        (results.length + 1) +
        " of " +
        count +
        "… Close to cancel.";
      function receive(row) {
        if (!out.isConnected || !dlg.open) return;
        if (row.error) {
          out.textContent = row.error;
          lock(false);
          verifier?.terminate();
          return;
        }
        results.push({ seed: c.seed, gaps: row });
        if (results.length < count) return nextSeed();
        verifier?.terminate();
        verifier = null;
        lock(false);
        verified = {
          ref,
          config,
          results,
          intervals: Measures.verify(
            results.map((x) => x.gaps),
            config.seed,
          ),
        };
        showVerified();
      }
      if (verifier) {
        verifier.onmessage = (e) => receive(e.data);
        verifier.postMessage(msg);
      } else setTimeout(() => receive(checkSeed(msg)), 10);
    }
    nextSeed();
  }
  return {
    mount,
    reset,
    update,
    analysis,
    halt,
    spotlight,
    setBaseline: (i) => {
      baseline = i;
      if (hasEnded) conclude();
    },
  };
})();
