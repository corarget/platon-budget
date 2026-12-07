import assert from "node:assert/strict";
import { defaultLifeResetData, validateLifeReset } from "../cloudflare-pages-budget/src/life-reset.mjs";

const data = defaultLifeResetData();
assert.equal(data.version, 1);
assert.equal(data.areas.length, 8);
assert.deepEqual(data.areas.map(area => area.baseline), [7, 8, 3, 3, 4, 6, 4, 3]);
assert.ok(data.areas.every(area => area.score === null));
assert.equal(validateLifeReset({ revision: 0, data }), null);

const invalidScore = structuredClone(data);
invalidScore.areas[0].score = 11;
assert.match(validateLifeReset({ revision: 0, data: invalidScore }), /оценки сфер/);

const duplicateArea = structuredClone(data);
duplicateArea.areas[1].id = duplicateArea.areas[0].id;
assert.match(validateLifeReset({ revision: 0, data: duplicateArea }), /оценки сфер/);

const invalidQuest = structuredClone(data);
invalidQuest.quests.push({
  id: "quest-1", title: "Тест", description: "", category: "other",
  cadence: "daily", areaId: null, active: true, createdAt: "2026-12-08",
});
assert.match(validateLifeReset({ revision: 0, data: invalidQuest }), /параметры квестов/);

const validQuest = structuredClone(data);
validQuest.quests.push({
  id: "quest-1", title: "Один конкретный шаг", description: "",
  category: "main", cadence: "daily", areaId: "career",
  active: true, createdAt: "2026-12-08",
});
validQuest.days.push({
  date: "2026-12-08", completedQuestIds: ["quest-1"],
  reflection: "Заметка", updatedAt: "2026-12-08",
});
assert.equal(validateLifeReset({ revision: 1, data: validQuest }), null);

console.log("PASS: Life Reset defaults and data validation");
