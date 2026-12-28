const { chromium } = require("playwright");
(async () => {
  let b = await chromium.launch({
    executablePath:
      process.env.CHROME ||
      (require("fs").existsSync("/usr/bin/chromium")
        ? "/usr/bin/chromium"
        : undefined),
    args: ["--no-sandbox"],
  });
  try {
    let p = await b.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    await p.goto(
      (process.env.URL || "http://localhost:4173/dist/") + "#classic",
    );
    await p.waitForFunction("R?.ep>=16");
    let s = await p.context().newCDPSession(p);
    for (let j = 0; j < 20; j++) {
      await s.send("Input.dispatchTouchEvent", {
        type: j ? "touchMove" : "touchStart",
        touchPoints: [{ x: 360 - j * 17, y: 585 }],
      });
      await p.waitForTimeout(14);
    }
    await s.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await p.waitForTimeout(550);
    let x = await p.evaluate('document.querySelector("#cards").scrollLeft');
    console.log("Swiped", x);
    if (!x) throw Error("swipe failed");
  } finally {
    await b.close();
  }
})();
