import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Window } from "happy-dom";

const code = await readFile(new URL("./hours-progress.js", import.meta.url), "utf8");
const window = new Window({settings:{enableJavaScriptEvaluation:true,suppressInsecureJavaScriptEnvironmentWarning:true}});
const document = window.document;
const calendar = (hours = {}) => Array.from({length:30}, (_,i) =>
  `<button class="calendar-day"><span>${i+1}</span><b>${hours[i+1] ?? "—"}</b></button>`).join("");
document.body.innerHTML = `<div id="root"><div class="hours-report">
<section class="hours-report-month"><select><option value="2025-11">ноябрь</option><option value="2025-10">октябрь</option></select></section>
<section class="hours-report-calendar"><div class="month-calendar">${calendar({1:"4:00",2:"1:45",4:"2:15"})}</div></section>
</div></div>`;
window.eval(code);
const text = () => document.querySelector(".hours-progress-value strong")?.textContent;
const plot = () => document.querySelector(".hours-progress-plot");
assert.equal(text(), "0 ч 0 мин");
assert.equal(plot().getAttribute("aria-valuenow"), "30");
plot().dispatchEvent(new window.KeyboardEvent("keydown",{key:"Home",bubbles:true}));
assert.equal(text(), "4 ч 0 мин");
plot().dispatchEvent(new window.KeyboardEvent("keydown",{key:"ArrowRight",bubbles:true}));
assert.equal(text(), "1 ч 45 мин");
plot().getBoundingClientRect = () => ({left:0,width:290});
plot().dispatchEvent(new window.PointerEvent("pointermove",{pointerType:"mouse",clientX:30}));
assert.equal(plot().getAttribute("aria-valuenow"), "4");
assert.equal(text(), "2 ч 15 мин");
plot().dispatchEvent(new window.PointerEvent("pointerleave",{pointerType:"mouse"}));
assert.equal(text(), "1 ч 45 мин");
plot().dispatchEvent(new window.MouseEvent("click",{clientX:20}));
assert.equal(plot().getAttribute("aria-valuenow"), "3");

document.querySelector(".hours-report-month select").value="2025-10";
document.querySelector(".month-calendar").innerHTML=calendar({3:"0:20"});
await new Promise(resolve => setTimeout(resolve,55));
assert.match(plot().getAttribute("aria-valuetext"), /октября.*0 ч 0 мин/);
assert.equal(document.querySelectorAll(".hours-progress").length, 1);
document.querySelector(".month-calendar").innerHTML=calendar();
await new Promise(resolve => setTimeout(resolve,55));
assert.match(document.querySelector(".hours-progress").textContent, /пока нет часов/);
await window.happyDOM.close();
console.log("PASS: accumulating hours, hover, taps, keyboard, month changes and empty state.");
