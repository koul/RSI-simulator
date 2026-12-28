const fs = require("node:fs");
const read = (p) => fs.readFileSync(p, "utf8");
let doc = read("index.html")
  .replace(
    /<link rel="stylesheet" href="style.css"\s*\/?>/,
    () =>
      "<style>" +
      read("style.css").replace(
        "inter.ttf",
        "data:font/ttf;base64," +
          fs.readFileSync("inter.ttf").toString("base64"),
      ) +
      "</style>",
  )
  .replaceAll(
    "mark.svg",
    "data:image/svg+xml;base64," +
      fs.readFileSync("mark.svg").toString("base64"),
  );
let worker =
  read("engine.js") +
  "\n" +
  read("race.js") +
  "\n" +
  read("measures.js") +
  "\n" +
  read("runner.js").replace(/importScripts\([^)]*\)/, "void 0");
doc = doc.replace(
  /<script src="(\w+\.js)"><\/script>/g,
  (_, file) =>
    "<script>\n" +
    (file == "engine.js"
      ? "const bundledWorker=URL.createObjectURL(new Blob([" +
        JSON.stringify(worker) +
        '],{type:"text/javascript"}));\n'
      : "") +
    read(file)
      .replaceAll(
        /new Worker\(["']runner.js["']\)/g,
        "new Worker(bundledWorker)",
      )
      .replaceAll(/location.protocol\s*([!=]+)\s*["']file:["']/g, (_, op) =>
        op.includes("!") ? "true" : "false",
      ) +
    "\n</script>",
);
fs.mkdirSync("dist", { recursive: true });
fs.writeFileSync(
  "dist/index.html",
  doc + "\n<!-- Inter font license\n" + read("OFL.txt") + "\n-->",
);
