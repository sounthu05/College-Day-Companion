// Run: node test/budgetMath.test.mjs
import assert from "node:assert/strict";
import { budgetStats, money } from "../src/budgetMath.js";

const stats = (budget, spent, amounts = []) =>
  budgetStats({ budget, spent, expenses: amounts.map((amount) => ({ amount })) });

// below the limit -> normal colour
let s = stats(200, 50);
assert.equal(s.isOverBudget, false);
assert.equal(s.percentUsed, 25);
assert.equal(s.barWidth, 25);
assert.equal(s.remaining, 150);

// exactly at the limit -> RED (reach), bar full, 0 remaining
s = stats(200, 200);
assert.equal(s.isOverBudget, true);
assert.equal(s.percentUsed, 100);
assert.equal(s.remaining, 0);

// just under -> not red
assert.equal(stats(200, 199.99).isOverBudget, false);

// over the limit -> red, bar capped at 100, true percentage kept
s = stats(200, 250);
assert.equal(s.isOverBudget, true);
assert.equal(s.barWidth, 100);
assert.equal(s.percentUsed, 125);
assert.equal(s.remaining, -50);

// untouched 0/0 is not an alarm; spending with budget 0 is
assert.equal(stats(0, 0).isOverBudget, false);
assert.equal(stats(0, 0).percentUsed, 0);
assert.equal(stats(0, 10).isOverBudget, true);
assert.equal(stats(0, 10).barWidth, 100);

// floating point noise is removed
assert.equal(money(0.1 + 0.2), 0.3);
s = stats(1, 0.1 + 0.2, [0.1, 0.2]);
assert.equal(s.total, 0.3);
assert.equal(s.earlierSpending, 0);

// legacy spending (old "spent" total, no transactions) is preserved as "earlier"
s = stats(200, 50, []);
assert.equal(s.earlierSpending, 50);
// legacy 50 + two new transactions: total 50+30+20=100 -> earlier stays 50
s = stats(200, 100, [30, 20]);
assert.equal(s.earlierSpending, 50);
assert.equal(s.percentUsed, 50);
// deleting a transaction lowers total and keeps the legacy part unchanged
s = stats(200, 70, [20]);
assert.equal(s.earlierSpending, 50);
// inconsistent data never produces a negative "earlier"
assert.equal(stats(200, 10, [30]).earlierSpending, 0);

console.log("budgetMath: all tests passed");
