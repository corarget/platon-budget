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
const shoppingAssetsBase64 = {
  "/assets/shopping-v18.css": ["text/css; charset=utf-8", Buffer.from(shoppingCssSource, "utf8").toString("base64")],
  "/assets/shopping-v18.js": ["text/javascript; charset=utf-8", Buffer.from(shoppingJsSource, "utf8").toString("base64")],
};
await writeFile(
  new URL("src/shopping-assets.generated.mjs", root),
  "export const shoppingAssetsBase64 = " + JSON.stringify(shoppingAssetsBase64) + ";\n"
    + "export const shoppingHtmlBase64 = " + JSON.stringify(Buffer.from(shoppingHtmlSource, "utf8").toString("base64")) + ";\n",
);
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
await cp(new URL("./frontend_source/public/brand-mark.svg", import.meta.url), new URL("assets/brand-mark.svg", worker));
await cp(new URL("./frontend_source/public/fonts/", import.meta.url), new URL("assets/fonts/", worker), { recursive: true });
const serviceWorkerSource = await readFile(new URL("site/sw.js", root), "utf8");
await writeFile(
  new URL("src/sw-data.generated.mjs", root),
  `export const serviceWorkerSource = ${JSON.stringify(serviceWorkerSource)};\n`,
);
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
html = html.replace(/<meta name="theme-color" content="[^"]*">/, '<meta name="theme-color" content="#171b1e">');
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
