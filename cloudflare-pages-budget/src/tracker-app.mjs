import { appearance, css, fontAssets, javascript, scriptPath, stylePath } from "virtual:tracker-client";

export const trackerScripts = {
  original: "/assets/index-TQ9kY0oO.js",
  replacement: scriptPath,
  styleOriginal: "/assets/index-EuoVVAhN.css",
  style: stylePath,
};

const stylesheet = [stylePath, "/assets/platon-tracker.css", trackerScripts.styleOriginal];
const scripts = [
  scriptPath,
  "/assets/platon-tracker.js",
  trackerScripts.original,
  "/assets/index-TQ9kY0oO-tracker-v2.js",
  "/assets/index-TQ9kY0oO-spend-v1.js",
];

export function serveTrackerApp(path, method) {
  const isStyle = stylesheet.includes(path);
  const isAppearance = path === "/assets/platon-appearance-v1.js";
  const font = fontAssets[path];
  if (!isStyle && !isAppearance && !scripts.includes(path) && !font) return null;
  const fontBytes = font ? Uint8Array.from(atob(font), character => character.charCodeAt(0)) : null;
  return new Response(method === "HEAD" ? null : fontBytes ?? (isStyle ? css : isAppearance ? appearance : javascript), {
    headers: {
      "Content-Type": font ? "font/woff2" : isStyle ? "text/css; charset=utf-8" : "text/javascript; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      ...(font ? { "Access-Control-Allow-Origin": "*" } : {}),
    },
  });
}
