import { cp, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { rolldown } from "rolldown";
import { build as buildFrontend } from "./frontend_source/node_modules/vite/dist/node/index.js";

const frontend = await buildFrontend({
  root: fileURLToPath(new URL("./frontend_source/", import.meta.url)),
  configFile: false,
  base: "./",
  publicDir: false,
  build: { write: false, reportCompressedSize: false },
});
const clientFiles = frontend.output.filter(file => /\.(js|css)$/.test(file.fileName));
if (clientFiles.filter(file => file.type === "chunk").length !== 1 || clientFiles.length !== 2) {
  throw new Error("Expected one tracker entry script and one stylesheet.");
}
const [script, style] = [clientFiles.find(file => file.type === "chunk"), clientFiles.find(file => file.type === "asset")];
const appearanceBuild = await rolldown({
  input: fileURLToPath(new URL("./frontend_source/appearance-bootstrap.ts", import.meta.url)),
  platform: "browser",
});
let appearance;
try {
  const { output } = await appearanceBuild.generate({ format: "iife", minify: true, inlineDynamicImports: true });
  appearance = output.find(file => file.type === "chunk").code;
} finally {
  await appearanceBuild.close();
}
const clientModule = `
export const scriptPath = ${JSON.stringify("/" + script.fileName)};
export const stylePath = ${JSON.stringify("/" + style.fileName)};
export const javascript = ${JSON.stringify(script.code)};
export const css = ${JSON.stringify(style.source)};
export const appearance = ${JSON.stringify(appearance)};
`;

const root = new URL("./cloudflare-pages-budget/", import.meta.url);
const buildConfig = new URL("config/", root);
const output = new URL("./cloudflare-worker-ready/.cloudflare/output/v1/", import.meta.url);
const worker = new URL("workers/default/", output);
const bundle = new URL("bundle/", worker);

await mkdir(bundle, { recursive: true });
await Promise.all([
  cp(new URL("site/", root), new URL("assets/", worker), { recursive: true }),
  cp(new URL("config.json", buildConfig), new URL("config.json", output)),
  cp(new URL("worker.config.json", buildConfig), new URL("worker.config.json", worker)),
]);
const build = await rolldown({
  input: fileURLToPath(new URL("src/worker.mjs", root)),
  platform: "browser",
  plugins: [{
    name: "platon-tracker-client",
    resolveId(id) { if (id === "virtual:tracker-client") return "\0" + id; },
    load(id) { if (id === "\0virtual:tracker-client") return clientModule; },
  }],
});
try {
  await build.write({ file: fileURLToPath(new URL("index.js", bundle)), format: "es", minify: true });
} finally {
  await build.close();
}
