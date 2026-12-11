// Pure budget calculations (no React / Firebase) so they can be unit-tested.

// Rounds to 2 decimals so sums like 0.1 + 0.2 never show as 0.30000000000000004.
export const money = (value) => Math.round((Number(value) || 0) * 100) / 100;

/**
 * @param {{budget:number, spent:number, expenses:Array<{amount:number}>}} input
 *   budget   – the limit the user set
 *   spent    – running total stored in Firestore (appData/budget.spent)
 *   expenses – individual transactions (users/{uid}/expenses)
 */
export function budgetStats({ budget, spent, expenses }) {
  const limit = money(budget);
  const total = money(spent);

  // Red as soon as spending REACHES the limit (>=), but never for an untouched 0/0.
  const isOverBudget = total > 0 && total >= limit;

  const percentUsed = limit > 0 ? (total / limit) * 100 : total > 0 ? 100 : 0;

  const tracked = money(
    expenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
  );

  return {
    limit,
    total,
    remaining: money(limit - total),
    isOverBudget,
    percentUsed,
    barWidth: Math.min(100, Math.max(0, percentUsed)),
    // Spending recorded before transaction history existed (no individual rows).
    earlierSpending: Math.max(0, money(total - tracked)),
  };
}
