const assert = require("assert");
const { score, bestDiscard } = require("./cribbage.js");
const t = (h, cut, crib) => score(h.split(" "), cut, crib).total;

assert.strictEqual(t("4D 5D 6H 3D", "9D", true), 8);
assert.strictEqual(t("6C 5D 4S 5H", "6S"), 24);
assert.strictEqual(t("3C 3D 2S AH", "4D"), 10);
assert.strictEqual(t("5H 5S 5C JD", "5D"), 29);
assert.strictEqual(t("2H 4H 6H 8H", "KH"), t("2H 4H 6H 8H", "KS") + 1);
assert.strictEqual(score("2H 4H 6H 8H".split(" "), "KS", true).parts.flush, 0);
assert.deepStrictEqual(bestDiscard("5D 2S 2H 2C KS".split(" "), true)[0].toss, ["5D"]);
console.log("All tests passed");
