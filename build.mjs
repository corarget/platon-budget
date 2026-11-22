import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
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
const fontAssets = Object.fromEntries(frontend.output
  .filter(file => file.type === "asset" && /\\.(woff2?|ttf|otf)$/.test(file.fileName))
  .map(file => ["/" + file.fileName, Buffer.from(file.source).toString("base64")]));
const clientModule = `
export const scriptPath = ${JSON.stringify("/" + script.fileName)};
export const stylePath = ${JSON.stringify("/" + style.fileName)};
export const javascript = ${JSON.stringify(script.code)};
export const css = ${JSON.stringify(style.source)};
export const appearance = ${JSON.stringify(appearance)};
export const fontAssets = ${JSON.stringify(fontAssets)};
`;


const root = new URL("./cloudflare-pages-budget/", import.meta.url);
const shoppingDir = new URL("./cloudflare-worker-ready/shopping/", import.meta.url);
const shoppingJs = await readFile(new URL("shopping.js", shoppingDir), "utf8");
const shoppingCss = await readFile(new URL("shopping.css", shoppingDir), "utf8");
const shoppingHtml = await readFile(new URL("shopping.html", shoppingDir), "utf8");
const shoppingModule = [
  "const files = " + JSON.stringify({
    "/assets/shopping-v16.js": ["text/javascript; charset=utf-8", shoppingJs],
    "/assets/shopping-v16.css": ["text/css; charset=utf-8", shoppingCss],
  }) + ";",
  "const html = " + JSON.stringify(shoppingHtml) + ";",
  "export function serveShoppingAsset(path, method) {",
  "  const file = files[path];",
  "  if (!file) return null;",
  '  return new Response(method === "HEAD" ? null : file[1], {',
  '    headers: { "Content-Type": file[0], "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },',
  "  });",
  "}",
  "export function shoppingPage(method) {",
  '  return new Response(method === "HEAD" ? null : html, {',
  "    headers: {",
  "      \"Content-Type\": \"text/html; charset=utf-8\", \"Cache-Control\": \"private, no-store\",",
  "      \"Content-Security-Policy\": \"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; style-src 'self' 'unsafe-inline'\",",
  "    },",
  "  });",
  "}",
].join("\n");
await writeFile(new URL("src/shopping-assets.generated.mjs", root), shoppingModule);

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
