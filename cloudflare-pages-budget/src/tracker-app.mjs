import { normalizeExpenseAmount } from "../../frontend_source/expense-amount.ts";
import { trackerReplacements } from "./tracker-patch.generated.mjs";

export const trackerScripts = {
  original: "/assets/index-TQ9kY0oO.js",
  replacement: "/assets/index-TQ9kY0oO-tracker-v2.js",
  previous: "/assets/index-TQ9kY0oO-spend-v1.js",
};

export function patchTrackerApp(source) {
  let updated = source;
  for (const [before, after] of trackerReplacements) {
    const index = updated.indexOf(before);
    if (index === -1 || index !== updated.lastIndexOf(before)) {
      throw new Error("Unexpected tracker asset while applying the tracker changes.");
    }
    updated = updated.slice(0, index) + after + updated.slice(index + before.length);
  }

  return "const normalizeExpenseAmount = (" + normalizeExpenseAmount.toString() + ");\n" + updated;
}

export async function serveTrackerApp(request, assets) {
  const response = await assets.fetch(new Request(new URL(trackerScripts.original, request.url), {
    method: request.method,
  }));
  const headers = {
    "Content-Type": "text/javascript; charset=utf-8",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (!response.ok || request.method === "HEAD") return new Response(null, { status: response.status, headers });

  const source = await response.text();
  try {
    return new Response(patchTrackerApp(source), { headers });
  } catch (error) {
    console.error(error.message);
    return new Response(source, { headers });
  }
}
