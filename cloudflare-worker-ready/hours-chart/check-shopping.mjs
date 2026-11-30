import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "../../frontend_source/node_modules/typescript/lib/typescript.js";

const parserSource = await readFile(new URL("../../frontend_source/shopping-parser.ts", import.meta.url), "utf8");
const parserJs = ts.transpileModule(parserSource, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const parserUrl = "data:text/javascript;base64," + Buffer.from(parserJs).toString("base64");
const { parseProductLine } = await import(parserUrl);
for (const [line,name,value,unit] of [
  ["творог 2пр 4", "творог 2пр", 4, undefined],
  ["творог 2 процента 4", "творог 2 процента", 4, undefined],
  ["творог 2% 180 г × 3", "творог 2% 180 г", 3, "pack"],
  ["творог 2% 3х180 г", "творог 2% 180 г", 3, "pack"],
  ["греч йогурт 2 уп.", "греч йогурт", 2, "pack"],
  ["молок литр 2пр 3", "молок литр 2пр", 3, undefined],
  ["бананы 500гр.", "бананы", 0.5, "kg"],
  ["0,75 кг яблок", "яблок", 0.75, "kg"],
  ["молоко 1,5 л", "молоко", 1.5, "l"],
  ["молоко 2,5%", "молоко 2,5%", undefined, undefined],
  ["творог 2,5", "творог 2,5", undefined, undefined],
  ["айран № 2", "айран № 2", undefined, undefined],
  ["бананы 1 штука", "бананы", 1, "pack"],
]) {
  const result = parseProductLine(line);
  assert.deepEqual([result.name,result.value,result.unit],[name,value,unit],line);
}
const component = await readFile(new URL("../../frontend_source/ShoppingPage.tsx", import.meta.url), "utf8");
assert.match(component,/useState/);
assert.match(component,/useMemo/);
assert.match(component,/localStorage\.setItem/);
assert.match(component,/attempt<3/);
assert.match(component,/response\.status===429\|\|response\.status>=500/);
assert.match(component,/Promise\.all/);
assert.match(component,/setInterval\(run,45_000\)/);
assert.match(component,/active\)return/);
assert.match(component,/notify\(/);
assert.match(component,/shopping-edit/);
assert.match(component,/shopping-options/);
console.log("PASS: quantity parsing, React shopping state, stale cache, transient retries and inline offer selection.");
