// Run: node test/greeting.test.mjs
import assert from "node:assert/strict";
import { getGreeting } from "../src/dateUtils.js";

const at = (h, m = 0) => getGreeting(new Date(2026, 10, 26, h, m));

assert.equal(at(4, 59), "Good night");
assert.equal(at(5, 0), "Good morning");
assert.equal(at(11, 59), "Good morning");
assert.equal(at(12, 0), "Good afternoon");
assert.equal(at(16, 59), "Good afternoon");
assert.equal(at(17, 0), "Good evening");
assert.equal(at(20, 59), "Good evening");
assert.equal(at(21, 0), "Good night");
assert.equal(at(23, 59), "Good night");
assert.equal(at(0, 0), "Good night");
for (let h = 0; h < 24; h += 1) assert.ok(at(h)); // every hour has a greeting

console.log("greeting: all tests passed");
