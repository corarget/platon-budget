import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import { rolldown } from "rolldown";
import { build as buildFrontend } from "./frontend_source/node_modules/vite/dist/node/index.js";


function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const name = Buffer.from(type);
  const body = Buffer.concat([name, data]);
  const header = Buffer.alloc(4); header.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4); checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([header, body, checksum]);
}
function createBrandLogoPng() {
  const size = 512, pixels = Buffer.alloc(size * size * 4);
  const colors = { dark:[35,41,44,255], light:[245,240,230,255], accent:[224,133,105,255] };
  function pixel(x,y,color) {
    if (x<0||y<0||x>=size||y>=size) return;
    pixels.set(color, (y*size+x)*4);
  }
  function roundedRect(x,y,w,h,r,color) {
    const minX=Math.max(0,Math.floor(x)),maxX=Math.min(size,Math.ceil(x+w));
    const minY=Math.max(0,Math.floor(y)),maxY=Math.min(size,Math.ceil(y+h));
    for(let py=minY;py<maxY;py++)for(let px=minX;px<maxX;px++){
      const cx=px+.5,cy=py+.5, qx=Math.max(x+r,Math.min(x+w-r,cx)), qy=Math.max(y+r,Math.min(y+h-r,cy));
      if((cx-qx)**2+(cy-qy)**2<=r*r)pixel(px,py,color);
    }
  }
  function circle(cx,cy,r,color) {
    for(let y=Math.floor(cy-r);y<=Math.ceil(cy+r);y++)for(let x=Math.floor(cx-r);x<=Math.ceil(cx+r);x++)
      if((x+.5-cx)**2+(y+.5-cy)**2<=r*r)pixel(x,y,color);
  }
  roundedRect(18,18,476,476,118,colors.dark);
  roundedRect(116,104,82,304,30,colors.light);
  roundedRect(154,104,246,188,78,colors.light);
  roundedRect(228,166,104,68,27,colors.dark);
  roundedRect(205,226,205,84,0,colors.dark);
  circle(352,354,27,colors.accent);
  const stride=size*4+1, raw=Buffer.alloc(stride*size);
  for(let y=0;y<size;y++)pixels.copy(raw,y*stride+1,y*size*4,(y+1)*size*4);
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(size,0);ihdr.writeUInt32BE(size,4);ihdr[8]=8;ihdr[9]=6;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),pngChunk("IHDR",ihdr),pngChunk("IDAT",deflateSync(raw)),pngChunk("IEND",Buffer.alloc(0))]);
}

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
const clientModule = `
export const scriptPath = ${JSON.stringify("/" + script.fileName)};
export const stylePath = ${JSON.stringify("/" + style.fileName)};
export const javascript = ${JSON.stringify(script.code)};
export const css = ${JSON.stringify(style.source)};
`;

const root = new URL("./cloudflare-pages-budget/", import.meta.url);
const shoppingSource = new URL("../cloudflare-worker-ready/shopping/", root);
const shoppingHtmlSource = await readFile(new URL("shopping.html", shoppingSource), "utf8");
const shoppingCssSource = await readFile(new URL("shopping.css", shoppingSource), "utf8");
const shoppingJsSource = await readFile(new URL("shopping.js", shoppingSource), "utf8");
const uiAssetsPath = new URL("src/ui-assets.generated.mjs", root);
let uiAssetsSource = await readFile(uiAssetsPath, "utf8");
const shoppingAssetEntries = [
  ["/assets/shopping-v16.css", "text/css; charset=utf-8", shoppingCssSource],
  ["/assets/shopping-v16.js", "text/javascript; charset=utf-8", shoppingJsSource],
];
for (const [assetPath] of shoppingAssetEntries) {
  const marker = JSON.stringify(assetPath) + ":";
  const found = uiAssetsSource.indexOf(marker);
  if (found >= 0) {
    const lineStart = uiAssetsSource.lastIndexOf("\n", found) + 1;
    const lineEnd = uiAssetsSource.indexOf("\n", found);
    uiAssetsSource = uiAssetsSource.slice(0, lineStart) + uiAssetsSource.slice(lineEnd + 1);
  }
}
const newEntries = shoppingAssetEntries.map(([assetPath, mime, content]) =>
  "  " + JSON.stringify(assetPath) + ": " + JSON.stringify([mime, content]) + ","
).join("\n");
uiAssetsSource = uiAssetsSource.replace("const files = {", "const files = {\n" + newEntries);
const htmlStart = uiAssetsSource.indexOf("const shoppingHtml = ");
const exportStart = uiAssetsSource.indexOf("export function serveUiAsset", htmlStart);
const htmlEnd = uiAssetsSource.lastIndexOf(";", exportStart);
if (htmlStart < 0 || exportStart < 0 || htmlEnd < 0) throw new Error("shopping HTML template not found in generated UI assets");
uiAssetsSource = uiAssetsSource.slice(0, htmlStart)
  + "const shoppingHtml = " + JSON.stringify(shoppingHtmlSource) + ";"
  + uiAssetsSource.slice(htmlEnd + 1);
await writeFile(uiAssetsPath, uiAssetsSource);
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
await cp(new URL("./frontend_source/public/logo.png", import.meta.url), new URL("assets/logo.png", worker));
const serviceWorkerSource = await readFile(new URL("site/sw.js", root), "utf8");
await writeFile(
  new URL("src/sw-data.generated.mjs", root),
  `export const serviceWorkerSource = ${JSON.stringify(serviceWorkerSource)};\n`,
);
const logoBytes = createBrandLogoPng();
await writeFile(new URL("assets/logo.png", worker), logoBytes);
await writeFile(
  new URL("src/logo-data.generated.mjs", root),
  `export const logoPngBase64 = ${JSON.stringify(logoBytes.toString("base64"))};\n`,
);
const siteIndex = new URL("assets/index.html", worker);
let html = await readFile(siteIndex, "utf8");
html = html.replace(/<link rel="icon"[^>]*>/, '<link rel="icon" type="image/png" href="./logo.png">');
html = html.replace(/<meta name="theme-color" content="[^"]*">/, '<meta name="theme-color" content="#b6a18d">');
html = html.replace(/src="\.\/assets\/index-[^"]+\.js"/, `src="./${script.fileName}"`);
html = html.replace(/href="\.\/assets\/index-[^"]+\.css"/, `href="./${style.fileName}"`);
await writeFile(siteIndex, html);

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
