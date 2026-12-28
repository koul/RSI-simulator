const assert = require("node:assert/strict"),
  fs = require("fs"),
  pw = require("playwright");
(async () => {
  const browser = await (process.env.BROWSER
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
    let p = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    let failures = [];
    p.on("pageerror", (e) => {
      console.error(e);
      failures.push(e.message);
    });
    p.setDefaultTimeout(30000);
    let click = (id) => p.click("#" + id),
      close = () => click("close"),
      wait = (s) => p.waitForSelector(s),
      capture = async (name, el) => {
        if (!process.env.BROWSER) {
          await p.waitForTimeout(150);
          await (el ? p.locator(el) : p).screenshot({
            path: "evidence/" + name + ".png",
            fullPage: !el,
          });
        }
      };
    const url = process.env.URL || "http://localhost:4173/dist/";
    for (let hash of ["compute", "classic"]) {
      let race = hash === "compute";
      await p.goto(url + "#" + hash);
      await p.reload();
      await wait(".circuit");
      await wait("#play");
      if ((await p.textContent("#play")) === "Pause") await click("play");
      assert.equal(await p.locator(".circuit").count(), 4);
      await p.locator(".circuit").nth(1).click();
      await wait(".qInfo");
      await close();
      await p.check("#haltEdit");
      if (race) await click("finish");
      else {
        await p.selectOption("#speed", "Max");
        await click("play");
      }
      await wait(".spotHead");
      assert.match(
        await p.textContent(".spotHead"),
        race ? /Maze 35/ : /Generation 13/,
      );
      console.log(hash, await p.textContent(".spotHead"));
      await click("revealAgain");
      await p.waitForTimeout(1150);
      await capture("spotlight-" + hash, "dialog");
      await click("rawEdit");
      await close();
      await p.uncheck("#haltEdit");
      if (race) await click("finish");
      else await click("play");
      await wait("#recap");
      await capture("results-" + hash);
      const png = p.waitForEvent("download");
      await click("shareResult");
      let path = await (await png).path();
      assert(fs.statSync(path).size > 1000);
      await click("review");
      await wait("#gapPlot");
      await capture("analysis-" + hash, "dialog");
      await p.selectOption("#threshold", "90%");
      await p.selectOption("#versus", "Strategist");
      if (race) {
        await click("verifyNow");
        await p.waitForSelector(".statLine", { timeout: 100000 });
        assert.equal(await p.locator(".statLine").count(), 4);
      }
      await close();
      await click("information");
      await click("fullInfo");
      await wait(".circuit");
      assert.match(await p.textContent("#information"), /full map/);
      await click("information");
      await click("equalInfo");
      await wait(".circuit");
      assert.match(await p.textContent("#information"), /Equal information/);
      await p.setViewportSize({ width: 390, height: 844 });
      await click("analysis");
      await p.waitForTimeout(150);
      assert(
        await p.evaluate(
          () =>
            document.querySelector("dialog").scrollWidth <=
            document.querySelector("dialog").clientWidth + 1,
        ),
      );
      await close();
      await p.setViewportSize({ width: 1440, height: 1000 });
    }
    assert.deepEqual(failures, []);
    console.log("P0 interaction checks passed", browser.version());
  } finally {
    await browser.close();
  }
})();
