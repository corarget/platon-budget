export function withTrackerExtras(response, scripts) {
  return new HTMLRewriter().on('script[type="module"][src^="./assets/index-"][src$=".js"]', {
    element(script) {
      script.setAttribute("src", "." + scripts.replacement);
    },
  }).on('link[rel="stylesheet"][href^="./assets/index-"][href$=".css"]', {
    element(link) {
      link.setAttribute("href", "." + scripts.style);
    },
  }).on('meta[name="theme-color"]', {
    element(meta) {
      meta.setAttribute("content", "#f3f4ec");
    },
  }).transform(response);
}

