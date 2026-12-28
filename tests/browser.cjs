const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
(async () => {
  let b = process.env.BROWSER
    ? await require("playwright")[process.env.BROWSER].launch()
    : await chromium.launch({
        executablePath:
          process.env.CHROME ||
          (fs.existsSync("/usr/bin/chromium")
            ? "/usr/bin/chromium"
            : undefined),
        args: ["--no-sandbox"],
      });
  try {
    let p = await b.newPage(),
      errors = [],
      url = process.env.URL || "http://localhost:4173/";
    p.on("pageerror", (e) => {
      console.error(e);
      errors.push(e.message);
    });
    p.on("console", (m) => {
      if (m.type() == "error") errors.push(m.text());
    });
    p.setDefaultTimeout(15000);
    let click = (s) => p.click("#" + s),
      close = () => click("close"),
      wait = (s) => p.waitForFunction(s),
      get = (s) => p.evaluate(s);
    await p.goto(url + "#classic");
    await wait("R?.ep>=16");
    await click("play");
    await wait("!busy");
    for (let [id, k] of [
      ["step", "tick"],
      ["episode", "ep"],
      ["generation", "gen"],
    ]) {
      let n = await get("R." + k);
      await click(id);
      await wait("R." + k + "==" + (n + 1));
    }
    for (let i = 0; i < 4; i++) {
      await p.locator(".inspect").nth(i).click();
      await p.waitForSelector("#cell");
      await p.selectOption(
        "#layer",
        "Policy".replace("Policy", i ? "Policy" : "Heatmap"),
      );
      if (i == 3) await click("ruleedit");
      await close();
    }
    for (let id of [
      "learn",
      "method",
      "tree",
      "history",
      "perf",
      "presets",
      "options",
      "large",
      "settings",
      "intelligence",
    ]) {
      await click(id);
      await close();
    }
    await click("research");
    await p.fill("#gens", "1");
    await click("runBatch");
    await p.waitForSelector("#downloadReport");
    await click("switchTest");
    await click("runBatch");
    await p.waitForSelector("#downloadReport");
    await close();
    await click("edit");
    await click("Clear");
    await p.selectOption("#tool", "Terrain");
    await p.locator("article canvas").click();
    await click("Undo");
    await click("Redo");
    await click("challenge");
    await wait("R.c.custom!==null");
    assert(await get("R.m.cost.includes(5)"));
    await click("export");
    await click("save");
    for (let id of ["summary", "json", "csv", "png"]) {
      if (id == "csv" || id == "png") {
        await close();
        await click("episode");
        await wait("!busy");
        await click("export");
      }
      let download = p.waitForEvent("download");
      await click(id);
      let f = await (await download).path();
      assert(fs.statSync(f).size > 50);
      if (id == "json") {
        let x = JSON.parse(fs.readFileSync(f));
        await p.setInputFiles("#import", f);
        await wait("!dlg.open && !busy");
        assert.equal(await get("R.tick"), x.tick);
      }
      if (id == "json") await click("export");
    }
    await close();
    let hash = await get("btoa(JSON.stringify(R.c))");
    await p.goto(url + "#" + hash);
    await p.reload();
    await wait("R?.m.cost.includes(5)");
    await click("intelligence");
    await click("forget2");
    await wait('R.c.family=="Unseen"');
    await click("reset");
    await wait("R.tick===0");
    await click("new");
    await wait("R.tick>0");
    await click("theme");
    await click("theme");
    await p.selectOption("#speed", "Max");
    await wait("R.gen>=8");
    await click("play");
    await p.goto(url + "#classic");
    await p.reload();
    await wait("R?.ep>=16");
    for (let [width, height] of [
      [1920, 1080],
      [1440, 900],
      [1366, 768],
      [1024, 768],
      [768, 1024],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(200);
      assert(
        await get("document.documentElement.scrollWidth<=innerWidth+1"),
        String(width),
      );
      if (!process.env.BROWSER)
        await p.screenshot({
          path: "evidence/" + width + "x" + height + ".png",
          fullPage: true,
        });
    }
    await p.locator("#dots button").last().click();
    await p.locator(".inspect").last().click();
    await p.waitForSelector("#rule");
    assert.deepEqual(errors, []);
    console.log(
      process.env.BROWSER || "Chromium",
      "interaction suite passed",
      b.version(),
    );
  } finally {
    await b.close();
  }
})();
