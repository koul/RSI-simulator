const dlg = $("dialog"),
  body = $("article"),
  on = (id, fn) => ($("#" + id).onclick = fn),
  palette = () =>
    document.body.classList.contains("light") ? lightColors : colors;
const options = (a) => a.map((x) => "<option>" + x + "</option>").join(""),
  raw = (o) =>
    "<pre>" + JSON.stringify(o, null, 2).replaceAll("<", "&lt;") + "</pre>",
  btn = (id, label) => '<button id="' + id + '">' + label + "</button>";
let R,
  worker,
  playing = true,
  busy = false,
  last = 0,
  credit = 0,
  fps = 0,
  sps = 0,
  eps = 0,
  keepState,
  warmStart,
  started,
  previous,
  toastTimer;
function toast(t) {
  $("#toast").textContent = t;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").textContent = ""), 3200);
}
function modal(title, html, wide = false) {
  $("#title").textContent = title;
  body.innerHTML = html;
  dlg.classList.toggle("wide", wide);
  dlg.showModal();
  dlg.scrollTop = 0;
}
on("close", () => dlg.close());
dlg.onclick = (e) => {
  if (
    e.target == dlg &&
    (e.clientX < dlg.getBoundingClientRect().left ||
      e.clientX > dlg.getBoundingClientRect().right)
  )
    dlg.close();
};
$$("i").forEach((i) => (i.innerHTML = icon(i.textContent)));
$$("[title]").forEach((b) => (b.ariaLabel = b.title));
$("#speed").innerHTML = options([
  "0.25×",
  "0.5×",
  "1×",
  "2×",
  "5×",
  "10×",
  "50×",
  "Max",
]);
const defaultSpeed = "5×";
$("#speed").value = defaultSpeed;
$("#metric").innerHTML = options(metrics);
function cards() {
  $("#cards").innerHTML = names
    .map(
      (x, i) =>
        '<section class="box card" style="--c:' +
        palette()[i] +
        '"><div class="row"><span class="avatar">' +
        icon("a" + i) +
        "</span><div><h3>" +
        x +
        "</h3><small>" +
        types[i] +
        '</small></div><button title="Expand ' +
        x +
        '">' +
        icon("expand") +
        '</button></div><canvas class="maze" aria-label="' +
        x +
        ' live maze"></canvas><div class="stats"></div><button class="inspect">' +
        icon("brain") +
        " Inspect Brain</button></section>",
    )
    .join("");
  $("#legend").innerHTML = $("#dots").innerHTML = names
    .map(
      (x, i) =>
        '<button aria-label="' +
        x +
        '"><span class="dot" style="--c:' +
        palette()[i] +
        '"></span></button>',
    )
    .join("");
  $$(".card").forEach((el, i) => {
    el.querySelector("button").onclick = () => inspect(i, true);
    el.querySelector(".inspect").onclick = () => inspect(i);
    el.querySelector("canvas").onclick = (e) => inspect(i, false, cell(e, R.m));
    let b = $$("#legend button")[i];
    b.innerHTML += names[i].slice(4);
    b.onclick = () => {
      visible[i] = !visible[i];
      b.style.opacity = visible[i] ? 1 : 0.35;
      chart($("#graph"));
    };
    $$("#dots button")[i].onclick = () =>
      el.scrollIntoView({ inline: "center", block: "nearest" });
  });
}
function cell(e, m) {
  let rect = e.target.getBoundingClientRect(),
    idx = (x) =>
      clamp(Math.floor((x / rect.width) * (m.n + 0.32) - 0.16), 0, m.n - 1);
  return idx(e.clientX - rect.left) + idx(e.clientY - rect.top) * m.n;
}
function status() {
  $("#play").innerHTML =
    icon(playing ? "pause" : "play") +
    (playing ? "Pause" : R?.stop ? "Replay" : "Play");
  $("#status").textContent = playing ? "Live" : R?.stop ? "Finished" : "Paused";
}
function pause() {
  playing = false;
  credit = 0;
  status();
}
function eventHTML(e, j) {
  let title =
    e.type == "Rule proposal"
      ? (e.accepted ? "Accepted" : "Rejected") +
        " rule edit · Δ " +
        (e.delta * 100).toFixed(2) +
        " pp"
      : e.type == "Strategy trial"
        ? e.accepted
          ? "Selected new strategy · +" + (e.gain * 100).toFixed(1) + " pp"
          : "Retained learning strategy"
        : e.type == "Personal best"
          ? "New best path · " + e.steps + " steps"
          : "Maze loaded · seed " + e.seed;
  return (
    '<button class="event" style="--c:' +
    palette()[e.i] +
    '" data-event="' +
    j +
    '"><b>G' +
    String(e.gen).padStart(3, "0") +
    '</b><i class="dot"></i><div><span>' +
    names[e.i].slice(4) +
    "</span> &nbsp;" +
    title +
    "</div>" +
    icon("right") +
    "</button>"
  );
}
document.addEventListener("click", (e) => {
  let b = e.target.closest("[data-event]");
  if (b) detail(R.events[+b.dataset.event]);
});
let lastEp = -1,
  positions = [];
function render(force = false) {
  if (!R) return;
  let changed = force || lastEp != R.ep;
  if (changed) {
    $("#seed").innerHTML =
      (warmStart ? "Demo seed" : "Seed") + " <b>" + R.c.seed + "</b>";
    $("#seed").title = warmStart
      ? "Demonstration seed · 16 warm-up episodes"
      : "Change seed";
    $("#live").innerHTML =
      "Generation <b>" +
      (R.gen + (!R.pending || R.ep % R.c.epochs ? 1 : 0)) +
      "</b> Episode <b>" +
      (R.ep + !R.pending) +
      "</b>";
    chart($("#graph"));
    lastEp = R.ep;
  }
  if (changed || $("#feed").dataset.count != R.events.length) {
    $("#feed").dataset.count = R.events.length;
    $("#feed").innerHTML = R.events.slice(0, 5).map(eventHTML).join("");
  }
  R.a.forEach((a, i) => {
    let el = $$(".card")[i],
      wins = a.wins - (a.won && !R.pending ? 1 : 0);
    el.classList.toggle("solved", a.won);
    el.querySelector(".stats").innerHTML = ["Steps", "Success", "Compute"]
      .map(
        (x, k) =>
          "<span>" +
          x +
          "<b>" +
          [
            a.steps,
            R.ep ? Math.round((wins / R.ep) * 100) + "%" : "—",
            fmt(a.work),
          ][k] +
          "</b></span>",
      )
      .join("");
    el.querySelector(".stats").title =
      "Completed episodes · estimated work units · " +
      (a.won ? "Solved" : a.done ? "Stopped" : "In progress");
    let n = R.m.n,
      z = [(a.i % n) + 0.5, Math.floor(a.i / n) + 0.5],
      old = positions[i],
      t = performance.now();
    positions[i] = z;
    let cv = el.querySelector("canvas");
    if (
      playing &&
      old &&
      Math.hypot(z[0] - old[0], z[1] - old[1]) == 1 &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches &&
      $("#speed").selectedIndex <= 2
    ) {
      function animate(now) {
        if (positions[i] !== z) return;
        let f = clamp((now - t) / 75);
        draw(
          cv,
          R.m,
          a,
          i,
          "",
          z.map((v, k) => old[k] + (v - old[k]) * f),
        );
        if (f < 1) requestAnimationFrame(animate);
      }
      animate(t);
    } else draw(cv, R.m, a, i);
  });
  Insights.update();
}
let queue = [];
function send(data, fn) {
  if (busy) {
    queue.push([data, fn]);
    return;
  }
  busy = true;
  function receive(x) {
    busy = false;
    if (x.error) {
      pause();
      toast(x.error);
      return;
    }
    R = x;
    if (R.stop) pause();
    render(!!data.init);
    fn?.();
    if (queue.length) send(...queue.shift());
  }
  if (worker) {
    worker.onmessage = (e) => receive(e.data);
    worker.postMessage(data);
  } else receive(structuredClone(execute(structuredClone(data))));
}
function launch(c = { ...defaults }, warm = false, keep = null, auto = true) {
  Insights.reset(c);
  previous = R;
  compare = false;
  worker?.terminate();
  worker = null;
  queue = [];
  busy = false;
  dlg.close();
  started = performance.now();
  positions = [];
  if (location.protocol != "file:") worker = new Worker("runner.js");
  warmStart = warm;
  keepState = keep;
  playing = auto;
  credit = 0;
  status();
  send({ init: c, warm, keep }, status);
}
let stamp = 0,
  frames = 0,
  ticks = 0,
  episodes = 0;
function loop(now) {
  frames++;
  if (now - stamp >= 1000) {
    fps = Math.round((frames * 1000) / (now - stamp));
    sps = (R?.tick || 0) - ticks;
    eps = (R?.ep || 0) - episodes;
    ticks = R?.tick || 0;
    episodes = R?.ep || 0;
    frames = 0;
    stamp = now;
  }
  if (playing && R && !document.hidden) {
    let speed = parseFloat($("#speed").value) || 1e5;
    credit += Math.min(now - last, 100) * speed * 0.011;
    if (!busy && credit >= 1) {
      let count = Math.floor(credit);
      credit -= count;
      send({ count, stopAtEdit: Insights.halt() });
    }
  }
  last = now;
  requestAnimationFrame(loop);
}
on("play", () =>
  playing
    ? pause()
    : R.stop
      ? launch(R.c, false, keepState)
      : ((playing = true), status()),
);
for (let [id, key] of [
  ["step", "tick"],
  ["episode", "ep"],
  ["generation", "gen"],
])
  on(id, () => {
    pause();
    send({ key, full: true });
  });
on("reset", () => launch(R.c, false, keepState, false));
const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] % 999999;
on("new", () => launch({ ...R.c, seed: randomSeed(), custom: null }));
on("theme", () => {
  document.body.classList.toggle("light");
  cards();
  render(true);
});
on("cinema", () => {
  document.body.classList.toggle("cinema");
  requestAnimationFrame(() => render(true));
});
document.onkeydown = (e) => {
  if (dlg.open || ["INPUT", "SELECT", "BUTTON"].includes(e.target.tagName))
    return;
  if (e.code == "Space") {
    e.preventDefault();
    $("#play").click();
  }
  if (e.key == "Escape" && document.body.classList.contains("cinema"))
    $("#cinema").click();
};
on("history", () => {
  pause();
  modal("Discovery timeline", R.events.map(eventHTML).join(""));
});
function interactive(cv) {
  cv.onpointermove = (e) => {
    let n = zoom ? Math.min(zoom, R.ep) : R.ep;
    hover = Math.round(((e.offsetX - 59) / (cv.clientWidth - 84)) * (n - 1));
    if (R) chart(cv);
  };
  cv.onpointerleave = () => {
    hover = -1;
    chart(cv);
  };
  if (R) chart(cv);
}
$("#metric").onchange = () => chart($("#graph"));
on("large", () => {
  pause();
  modal(
    metrics[$("#metric").selectedIndex] + " by episode",
    '<canvas style="max-width:none;height:380px"></canvas><p>Vertical marks indicate accepted rules in green and maze changes in gold. Hover for episode values.</p>',
    true,
  );
  interactive($("article canvas"));
});
on("options", () => {
  modal(
    "Chart options",
    '<label>Moving average · episodes<select id="smooth">' +
      options([1, 3, 5, 10]) +
      '</select></label><label>Show recent episodes<select id="zoom">' +
      options(["All", 10, 30, 100]) +
      "</select></label><p>Choose 1 for raw data. Rates and efficiency use percentages. Gains and validation differences use fractions. Strategy gain divides by population size. First solve shows path length at first success for each new maze.</p>",
  );
  if (previous?.rows.length) {
    body.insertAdjacentHTML(
      "beforeend",
      "<label>Previous run · dashed lines · seed " +
        previous.c.seed +
        '<input type="checkbox" id="compare" ' +
        (compare ? "checked" : "") +
        "></label>",
    );
    $("#compare").onchange = (e) => {
      compare = e.target.checked;
      chart($("#graph"));
    };
  }
  for (let [k, x] of [
    ["smooth", smooth],
    ["zoom", zoom || "All"],
  ]) {
    let el = $("#" + k);
    el.value = x;
    el.onchange = () => {
      smooth = +$("#smooth").value;
      zoom = +$("#zoom").value || 0;
      chart($("#graph"));
    };
  }
});
window.onresize = () => {
  wave();
  render(true);
};
const raceMode = !location.hash || location.hash === "#compute";
if (!raceMode) {
  cards();
  wave();
  requestAnimationFrame(loop);
}

// One experiment chooser on both screens. Presets belong to Maze Intelligence.
const experiments = [
  {
    route: "classic",
    name: "Maze Intelligence",
    description:
      "Compare learning methods, edit mazes and try different presets.",
    symbol: "a0",
  },
  {
    route: "compute",
    name: "Compute Race",
    description:
      "Give each agent the same budget and see when self-improvement pays off.",
    symbol: "chart",
  },
];
const activeExperiment = raceMode ? 1 : 0;
$("#experimentMenu").innerHTML =
  `<b>0${activeExperiment + 1}</b> ${experiments[activeExperiment].name} ${icon("down")}`;
function chooseExperiment(index) {
  if (index === activeExperiment) return dlg.close();
  location.hash = experiments[index].route;
  location.reload();
}
on("experimentMenu", () => {
  modal(
    "Choose an experiment",
    experiments
      .map(
        (item, index) =>
          `<button class="experiment-choice" aria-current="${index === activeExperiment}" data-choice="${index}">
      <span class="avatar">${icon(item.symbol)}</span>
      <span><strong>0${index + 1} · ${item.name}</strong><small>${item.description}</small></span>
      ${index === activeExperiment ? "<em>Current</em>" : icon("right")}
    </button>`,
      )
      .join("") + "<p>Switching experiments starts a new run.</p>",
  );
  $$("[data-choice]").forEach(
    (el) => (el.onclick = () => chooseExperiment(Number(el.dataset.choice))),
  );
});
