export const EXPENSE_CATEGORIES = [
  "Books",
  "Stationery",
  "Printing",
  "Travel",
  "Food",
  "Other",
];

// Rounds to 2 decimals so totals never show floating-point noise.
export const money = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export const formatMoney = (value) =>
  `₹${money(value).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

// "2026-11-30" -> "2026-11"
export const monthKeyOf = (iso) => String(iso).slice(0, 7);

export function monthExpenses(expenses, monthKey) {
  return expenses.filter((expense) => monthKeyOf(expense.date) === monthKey);
}

export function monthSpent(expenses, monthKey) {
  return money(
    monthExpenses(expenses, monthKey).reduce((sum, expense) => sum + Number(expense.amount), 0)
  );
}

export function categoryTotals(expenses, monthKey) {
  const totals = {};
  monthExpenses(expenses, monthKey).forEach((expense) => {
    totals[expense.category] = money((totals[expense.category] || 0) + Number(expense.amount));
  });
  return Object.entries(totals)
    .map(([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total);
}
