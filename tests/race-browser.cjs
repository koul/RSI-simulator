const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  pw = require("playwright");
(async () => {
  const b = await (process.env.BROWSER
    ? pw[process.env.BROWSER].launch()
    : pw.chromium.launch({
        executablePath:
          process.env.CHROME ||
          (fs.existsSync("/usr/bin/chromium")
            ? "/usr/bin/chromium"
            : undefined),
        args: ["--no-sandbox"],
      }));
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e);
    });
    p.setDefaultTimeout(20000);
    let click = (id) => p.click("#" + id),
      close = () => click("close");
    await p.goto(process.env.URL || "http://localhost:4173/dist/");
    await p.waitForSelector("#log button");
    assert.equal(await p.inputValue("#rate"), "5×");
    await p.waitForTimeout(200);
    if (!process.env.BROWSER)
      await p.screenshot({ path: "evidence/race-desktop.png", fullPage: true });
    await click("play");
    await click("nextRound");
    await p.waitForSelector("#finish:enabled");
    await click("finish");
    await p.waitForFunction(
      'document.querySelector("#play").textContent.includes("Replay")',
    );
    assert((await p.textContent("#gap")).includes("+1.22"));
    if (!process.env.BROWSER)
      await p.locator("#lower").screenshot({ path: "evidence/race-chart.png" });
    for (let id of ["all", "explain", "ledger", "learn", "method"]) {
      await click(id);
      await close();
    }
    await p.click("#log button");
    await close();
    await p.selectOption("#ref", "vs Strategist");
    assert((await p.textContent("#gap")).includes("+0.73"));
    await p.locator(".inspect").last().click();
    await close();
    const download = p.waitForEvent("download");
    await click("export");
    let data = JSON.parse(fs.readFileSync(await (await download).path()));
    assert.equal(data.frames.length, 48);
    await click("settings");
    await p.selectOption("#length", "16");
    await p.selectOption("#budget", "4000");
    await p.uncheck("#recursive");
    await p.uncheck("#adaptive");
    await p.click("form .primary");
    await p.waitForSelector("#finish:enabled");
    await click("benchmark");
    await click("beginTrials");
    await p.waitForSelector("#trialSave");
    assert((await p.textContent("#trialResult")).includes("0.00 pp"));
    await close();
    await click("reset");
    await p.waitForSelector("#finish:enabled");
    await click("theme");
    await click("theme");
    for (let width of [1920, 1366, 1280, 1101, 1024, 768, 390]) {
      await p.setViewportSize({ width, height: 844 });
      await p.waitForTimeout(110);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        String(width),
      );
    }
    if (!process.env.BROWSER)
      await p.screenshot({ path: "evidence/race-mobile.png", fullPage: true });
    async function checkChooser(active) {
      await click("experimentMenu");
      assert.deepEqual(
        await p.locator(".experiment-choice strong").allTextContents(),
        ["01 · Maze Intelligence", "02 · Compute Race"],
      );
      assert.equal(
        await p
          .locator(".experiment-choice[aria-current=true]")
          .getAttribute("data-choice"),
        String(active),
      );
    }
    assert(!(await p.isVisible("#presets")));
    await checkChooser(1);
    await p.click('[data-choice="0"]');
    await p.waitForFunction("R?.ep>=16");
    assert.equal(await p.inputValue("#speed"), "5×");
    await checkChooser(0);
    await p.click('[data-choice="0"]');
    await click("presets");
    assert.equal(await p.locator("article .event").count(), 12);
    await close();
    await checkChooser(0);
    await p.click('[data-choice="1"]');
    await p.waitForSelector("#log button");
    assert.deepEqual(errors, []);
    console.log("Compute Race browser checks passed", b.version());
  } finally {
    await b.close();
  }
})();
