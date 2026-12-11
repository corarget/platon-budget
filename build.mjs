import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname } from "node:path";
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
  const colors = { dark:[35,41,44,255], light:[245,240,230,255], accent:[183,160,107,255] };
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
  roundedRect(111,128,69,270,32,colors.light);
  circle(228,230,106,colors.light);
  circle(228,230,47,colors.dark);
  circle(391,313,34,colors.accent);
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
  build: { write: false, reportCompressedSize: false, cssCodeSplit: true },
});
const script = frontend.output.find(file => file.type === "chunk" && file.isEntry);
if (!script) throw new Error("Vite did not emit the tracker entry script.");
const entryCss = [...(script.viteMetadata?.importedCss ?? [])][0];
const style = frontend.output.find(file => file.type === "asset" && file.fileName === entryCss)
  ?? frontend.output.find(file => file.type === "asset" && file.fileName.endsWith(".css"));
if (!style) throw new Error("Vite did not emit the tracker entry stylesheet.");
const site = new URL("./cloudflare-pages-budget/site/", import.meta.url);
await rm(site, { recursive: true, force: true });
await mkdir(site, { recursive: true });
for (const file of frontend.output) {
  const destination = new URL(file.fileName, site);
  await mkdir(dirname(fileURLToPath(destination)), { recursive: true });
  await writeFile(destination, file.type === "asset" ? file.source : file.code);
}
await Promise.all([
  cp(new URL("./frontend_source/public/sw.js", import.meta.url), new URL("sw.js", site)),
  cp(new URL("./frontend_source/public/manifest.json", import.meta.url), new URL("manifest.json", site)),
  cp(new URL("./frontend_source/public/favicon.png", import.meta.url), new URL("favicon.png", site)),
  cp(new URL("./frontend_source/public/icons/", import.meta.url), new URL("icons/", site), { recursive: true }),
]);
const clientModule = `
export const scriptPath = ${JSON.stringify("/" + script.fileName)};
export const stylePath = ${JSON.stringify("/" + style.fileName)};
export const javascript = ${JSON.stringify(script.code)};
export const css = ${JSON.stringify(style.source)};
`;

const root = new URL("./cloudflare-pages-budget/", import.meta.url);
const buildConfig = new URL("config/", root);
const output = new URL("./cloudflare-worker-ready/.cloudflare/output/v1/", import.meta.url);
const worker = new URL("workers/default/", output);
const bundle = new URL("bundle/", worker);

await rm(output, { recursive: true, force: true });
await mkdir(bundle, { recursive: true });
await Promise.all([
  cp(new URL("site/", root), new URL("assets/", worker), { recursive: true }),
  cp(new URL("config.json", buildConfig), new URL("config.json", output)),
  cp(new URL("worker.config.json", buildConfig), new URL("worker.config.json", worker)),
]);
await cp(new URL("./frontend_source/public/logo.png", import.meta.url), new URL("assets/logo.png", worker));
await cp(new URL("./frontend_source/public/brand-mark.svg", import.meta.url), new URL("assets/brand-mark.svg", worker));
await cp(new URL("./frontend_source/public/fonts/", import.meta.url), new URL("assets/fonts/", worker), { recursive: true });
const brandMarkSvg = await readFile(new URL("./frontend_source/public/brand-mark.svg", import.meta.url), "utf8");
const logoBytes = createBrandLogoPng();
await writeFile(new URL("assets/logo.png", worker), logoBytes);
await writeFile(
  new URL("src/logo-data.generated.mjs", root),
  `export const logoPngBase64 = ${JSON.stringify(logoBytes.toString("base64"))};\nexport const brandMarkSvg = ${JSON.stringify(brandMarkSvg)};\n`,
);
const siteIndex = new URL("assets/index.html", worker);
let html = await readFile(siteIndex, "utf8");
html = html.replace(/<link rel="icon"[^>]*>/, '<link rel="icon" type="image/svg+xml" href="./brand-mark.svg">');
html = html.replace(/<link rel="apple-touch-icon"[^>]*>/, '<link rel="apple-touch-icon" href="./logo.png?v=4">');
html = html.replace(/<meta name="theme-color" content="[^"]*">/, '<meta name="theme-color" content="#f3f4ec">');
html = html.replace(/src="\.\/assets\/index-[^"]+\.js"/, `src="./${script.fileName}"`);
html = html.replace(/href="\.\/assets\/index-[^"]+\.css"/, `href="./${style.fileName}"`);
await writeFile(siteIndex, html);
const serviceWorkerTemplate = await readFile(new URL("./frontend_source/public/sw.js", import.meta.url), "utf8");
const serviceWorkerVersion = createHash("sha256").update(await readFile(siteIndex)).update(serviceWorkerTemplate).digest("hex").slice(0,12);
const serviceWorkerSource = serviceWorkerTemplate.replaceAll("__PLATON_VERSION__", serviceWorkerVersion)
  .replace(/const VERSION='[^']*'/, "const VERSION='platon-everyday-" + serviceWorkerVersion + "'");
await writeFile(
  new URL("src/sw-data.generated.mjs", root),
  `export const serviceWorkerSource = ${JSON.stringify(serviceWorkerSource)};\n`,
);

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
