import { css, javascript, scriptPath, stylePath } from "virtual:tracker-client";

export const trackerScripts = {
  original: "/assets/index-TQ9kY0oO.js",
  replacement: scriptPath,
  styleOriginal: "/assets/index-EuoVVAhN.css",
  style: stylePath,
};

const stylesheet = [stylePath, "/assets/platon-tracker.css", trackerScripts.styleOriginal];
const scripts = [
  scriptPath,
  trackerScripts.original,
  "/assets/index-TQ9kY0oO-tracker-v2.js",
  "/assets/index-TQ9kY0oO-spend-v1.js",
];

export function serveTrackerApp(path, method) {
  const isStyle = stylesheet.includes(path);
  if (!isStyle && !scripts.includes(path)) return null;
  return new Response(method === "HEAD" ? null : isStyle ? css : javascript, {
    headers: {
      "Content-Type": isStyle ? "text/css; charset=utf-8" : "text/javascript; charset=utf-8",
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
