const assert = require("assert");
const { score, explain, held, bestCuts, bestDiscard, DECK } = require("./cribbage.js");
const t = (h, cut, crib) => score(h.split(" "), cut, crib).total;

assert.strictEqual(t("4D 5D 6H 3D", "9D", true), 8);
assert.strictEqual(t("6C 5D 4S 5H", "6S"), 24);
assert.strictEqual(t("3C 3D 2S AH", "4D"), 10);
assert.strictEqual(t("5H 5S 5C JD", "5D"), 29);
assert.strictEqual(t("2H 4H 6H 8H", "KH"), t("2H 4H 6H 8H", "KS") + 1);
assert.strictEqual(score("2H 4H 6H 8H".split(" "), "KS", true).parts.flush, 0);
assert.deepStrictEqual(bestDiscard("5D 2S 2H 2C KS".split(" "), true)[0].toss, ["5D"]);
// The breakdown must always add up to the score.
for (let i = 0; i < 20000; i++) {
  const d = [...DECK].sort(() => Math.random() - 0.5).slice(0, 5);
  const crib = i % 2 === 0;
  const sum = explain(d.slice(0, 4), d[4], crib).reduce((a, x) => a + x.points, 0);
  assert.strictEqual(sum, score(d.slice(0, 4), d[4], crib).total, d.join(" "));
}
assert.strictEqual(held("5D 2S 2H 2C".split(" ")), 6);
assert.strictEqual(held("2H 4H 6H 8H".split(" ")), 4);
assert.strictEqual(held("JH 2S 3D 9C".split(" ")), 2);
assert.strictEqual(bestCuts("5H 5S 5C JD".split(" "), "5H 5S 5C JD".split(" "))[0].points, 29);
const cam = require("./camera.js");
const [whole, ...close] = cam.tiles(3000, 2000);
assert.strictEqual(close.length, 4);
// A box drawn on a tile must map back to the same spot in the photo.
for (const tile of [whole, ...close]) {
  const { k, left, top } = cam.fit(tile);
  const x = tile.x + tile.w / 2, y = tile.y + tile.h / 2;
  const at = (px, py) => [(px - tile.x) * k + left, (py - tile.y) * k + top];
  const [x1, y1] = at(x - 20, y - 20), [x2, y2] = at(x + 20, y + 20);
  const [b] = cam.toPhoto([{ x1, y1, x2, y2 }], tile, 3000, 2000);
  assert(Math.abs(b.x1 - (x - 20)) < 1e-6 && Math.abs(b.y2 - (y + 20)) < 1e-6);
}
// Two reads of one corner: the surer one wins.
const box = { x1: 0, y1: 0, x2: 10, y2: 10 };
const seen = cam.toCards([{ ...box, cls: 0, score: 0.5 }, { ...box, cls: 1, score: 0.9 }], ["QS", "10S"]);
assert.deepStrictEqual(seen.map(c => c.name), ["10S"]);
const order = list => cam.inPhotoOrder(list).map(c => c.name).join();
assert.strictEqual(order([{ name: "b", x: 200, y: 5 }, { name: "a", x: 10, y: 9 }]), "a,b");
assert.strictEqual(order([{ name: "b", x: 5, y: 300 }, { name: "a", x: 30, y: 10 }]), "a,b");
// Live scan only trusts cards seen in two or more frames.
global.toCards = cam.toCards;
const { settle } = require("./live.js");
const frames = [[{ ...box, cls: 0, score: 0.5 }], [{ ...box, cls: 1, score: 0.9 }], [{ ...box, cls: 1, score: 0.8 }]];
assert.deepStrictEqual(settle(frames, ["QS", "10S"]).map(c => c.name), ["10S"]);
assert.strictEqual(settle(frames.slice(0, 2), ["QS", "10S"]).length, 0);
console.log("All tests passed");
