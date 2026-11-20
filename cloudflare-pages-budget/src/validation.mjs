const dateFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Minsk" });
export const MAX_BUDGET_BYTES = 1_950_000;
export const MAX_IMPORT_BYTES = 2_200_000;

const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const validDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
  const parsed = new Date(value + "T00:00:00Z");
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
};
const validMoney = value => typeof value === "number" && value >= 0 && value <= 1_000_000_000
  && Number(value.toFixed(2)) === value;

export function validateBudget(value, now = new Date()) {
  if (!isObject(value) || !Number.isSafeInteger(value.revision) || value.revision < 0
      || !isObject(value.data) || !isObject(value.data.months) || !Array.isArray(value.data.transactions)) {
    return "Некорректные данные бюджета";
  }

  const { months, transactions, cash, finance, goals, envelopes, recurring, changeLog } = value.data;
  if (finance !== undefined && (!isObject(finance) || !validMoney(finance.reserve)
      || !validMoney(finance.bills) || (finance.payDate !== undefined && !validDate(finance.payDate)))) {
    return "Проверь резерв, обязательные платежи и дату выплаты";
  }
  const validId = value => typeof value === "string" && value.length > 0 && value.length <= 100;
  const validMonth = value => typeof value === "string" && /^\d{4}-\d{2}$/.test(value) && validDate(value + "-01");
  if (goals !== undefined && (!Array.isArray(goals) || goals.length > 100 ||
      goals.some(goal => !isObject(goal) || !validId(goal.id) || typeof goal.name !== "string" ||
        !goal.name.trim() || goal.name.length > 80 || !validMoney(goal.target) || goal.target <= 0 ||
        !validMoney(goal.saved) || goal.saved > goal.target || !validDate(goal.deadline)))) return "Проверь цели и накопления";
  if (envelopes !== undefined && (!Array.isArray(envelopes) || envelopes.length > 300 ||
      envelopes.some(item => !isObject(item) || !validId(item.id) || typeof item.name !== "string" ||
        !item.name.trim() || item.name.length > 60 || !validMonth(item.month) ||
        !validMoney(item.amount) || item.amount <= 0 || typeof item.category !== "string" ||
        !item.category.trim() || item.category.length > 50))) return "Проверь виртуальные бюджеты";
  if (recurring !== undefined && (!Array.isArray(recurring) || recurring.length > 100 ||
      recurring.some(item => !isObject(item) || !validId(item.id) || typeof item.name !== "string" ||
        !item.name.trim() || item.name.length > 80 || !validMoney(item.amount) || item.amount <= 0 ||
        typeof item.category !== "string" || !item.category.trim() || item.category.length > 50 ||
        !Number.isInteger(item.day) || item.day < 1 || item.day > 31 || typeof item.active !== "boolean" ||
        !Array.isArray(item.paidMonths) || item.paidMonths.length > 120 || item.paidMonths.some(month => !validMonth(month))))) return "Проверь регулярные расходы";
  if (changeLog !== undefined && (!Array.isArray(changeLog) || changeLog.length > 300 ||
      changeLog.some(item => !isObject(item) || !validId(item.id) || typeof item.at !== "string" ||
        !Number.isFinite(Date.parse(item.at)) || typeof item.entity !== "string" ||
        typeof item.action !== "string" || typeof item.details !== "string" || item.details.length > 300))) return "Некорректная история изменений";
  const monthEntries = Object.entries(months);
  if (monthEntries.length === 0 || monthEntries.length > 600 || transactions.length > 20_000) {
    return "Некорректные данные бюджета";
  }

  const names = new Map();
  for (const [key, month] of monthEntries) {
    if (!validDate(key + "-01") || !isObject(month) || !validMoney(month.salary)
        || !Array.isArray(month.categories) || month.categories.length > 100) {
      return "Проверь настройки месяца";
    }
    const start = month.payStart ?? 5;
    const end = month.payEnd ?? 15;
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end > 28 || start > end) {
      return "Проверь окно выплаты зарплаты";
    }
    const categories = new Set();
    for (const category of month.categories) {
      if (!isObject(category) || typeof category.name !== "string" || !category.name.trim()
          || category.name.length > 50 || !validMoney(category.limit)
          || (category.archived !== undefined && typeof category.archived !== "boolean")
          || categories.has(category.name.toLowerCase())) {
        return "Проверь категории и лимиты";
      }
      categories.add(category.name.toLowerCase());
    }
    names.set(key, categories);
  }

  const ids = new Set();
  const validPayment = payment => isObject(payment) && typeof payment.id === "string"
    && payment.id.length > 0 && payment.id.length <= 100 && !ids.has(payment.id)
    && validDate(payment.date) && validMoney(payment.amount) && payment.amount > 0;
  for (const expense of transactions) {
    if (!validPayment(expense) || typeof expense.category !== "string"
        || !names.get(expense.date.slice(0, 7))?.has(expense.category.toLowerCase())
        || (expense.note != null && (typeof expense.note !== "string" || expense.note.length > 200))) {
      return "Проверь сумму, категорию и дату операции";
    }
    ids.add(expense.id);
  }

  if (cash == null) return null;
  if (!isObject(cash) || !validDate(cash.openingDate) || !validMoney(cash.openingBalance)
      || !Array.isArray(cash.incomes) || cash.incomes.length > 600) {
    return "Проверь начальный баланс";
  }
  const today = dateFormat.format(now);
  if (cash.openingDate > today) return "Начальная дата не может быть в будущем";
  if (transactions.some(expense => expense.date < cash.openingDate)) {
    return "Начальная дата должна быть не позже первой траты";
  }
  const incomeMonths = new Set();
  for (const income of cash.incomes) {
    if (!validPayment(income) || !names.has(income.month) || incomeMonths.has(income.month)
        || income.date < cash.openingDate || income.date > today) {
      return "Проверь сумму и дату фактического поступления";
    }
    ids.add(income.id);
    incomeMonths.add(income.month);
  }
  return null;
}

export const validGoogleUrl = url => typeof url === "string"
  && /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url.trim())
  && url === url.trim();
