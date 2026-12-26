import { build } from "/Users/eduardsekan/ChristApp/node_modules/vite/dist/node/index.js";
import fs from "fs";
const d = import.meta.dirname;
await build({ configFile: false, logLevel: "error", root: d, define: { "process.env.NODE_ENV": '"production"' }, build: { outDir: d + "/.out", minify: false, lib: { entry: d + "/concept.ts", formats: ["iife"], name: "c", fileName: () => "c.js" } } });
fs.writeFileSync(d + "/.out/c.html", "<body style='margin:0'><canvas width=1600 height=1500></canvas><script>" + fs.readFileSync(d + "/.out/c.js", "utf8") + "</script>");
