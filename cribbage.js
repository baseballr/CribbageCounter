const RANKS = ["A","2","3","4","5","6","7","8","9","10","J","Q","K"];
const SUITS = ["S","H","D","C"];
const DECK = RANKS.flatMap(r => SUITS.map(s => r + s));
const rank = c => RANKS.indexOf(c.slice(0, -1)) + 1;
const suit = c => c.slice(-1);

function combos(a, k) {
  if (k === 0) return [[]];
  return a.flatMap((x, i) => combos(a.slice(i + 1), k - 1).map(r => [x, ...r]));
}

function score(hand, cut, isCrib = false) {
  const order = [...hand, cut].map(rank);
  const values = order.map(n => Math.min(n, 10));
  const p = { fifteens: 0, pairs: 0, runs: 0, flush: 0, nobs: 0 };
  for (let k = 2; k <= 5; k++)
    for (const c of combos(values, k))
      if (c.reduce((a, b) => a + b) === 15) p.fifteens += 2;
  for (const [a, b] of combos(order, 2)) if (a === b) p.pairs += 2;
  for (const k of [5, 4, 3]) { // only the longest run length counts
    const n = combos(order, k).filter(c =>
      c.sort((a, b) => a - b).every((v, i) => v === c[0] + i)).length;
    if (n) { p.runs = n * k; break; }
  }
  if (hand.every(c => suit(c) === suit(hand[0]))) {
    if (suit(cut) === suit(hand[0])) p.flush = 5;
    else if (!isCrib) p.flush = 4;
  }
  if (hand.includes("J" + suit(cut))) p.nobs = 1;
  return { total: Object.values(p).reduce((a, b) => a + b), parts: p };
}

// Every scoring combination, in the order you'd count them at the table.
function explain(hand, cut, isCrib = false) {
  const cards = [...hand, cut].sort((a, b) => rank(a) - rank(b));
  const items = [];
  const add = (label, used, points) => items.push({ label, cards: used, points });
  for (let k = 2; k <= 5; k++)
    for (const c of combos(cards, k))
      if (c.reduce((t, x) => t + Math.min(rank(x), 10), 0) === 15) add("Fifteen", c, 2);
  for (const c of combos(cards, 2))
    if (rank(c[0]) === rank(c[1])) add("Pair", c, 2);
  for (const k of [5, 4, 3]) {
    const runs = combos(cards, k).filter(c => c.every((x, i) => rank(x) === rank(c[0]) + i));
    for (const c of runs) add("Run of " + k, c, k);
    if (runs.length) break;
  }
  if (hand.every(c => suit(c) === suit(hand[0]))) {
    if (suit(cut) === suit(hand[0])) add("Flush", cards, 5);
    else if (!isCrib) add("Flush", hand, 4);
  }
  const jack = "J" + suit(cut);
  if (hand.includes(jack)) add("Nobs (jack matches the cut suit)", [jack], 1);
  return items;
}

// Points the kept cards are sure to score, before the cut.
function held(keep) {
  return explain(keep.slice(0, 3), keep[3])
    .filter(x => !x.label.startsWith("Nobs"))
    .reduce((t, x) => t + (x.label === "Flush" ? 4 : x.points), 0);
}

// The three card ranks that help the kept hand most.
function bestCuts(keep, seen) {
  return RANKS.map(r => {
    const scores = DECK.filter(c => c.slice(0, -1) === r && !seen.includes(c))
      .map(cut => score(keep, cut).total);
    return { rank: r, count: scores.length, points: Math.max(...scores) };
  }).filter(x => x.count).sort((a, b) => b.points - a.points).slice(0, 3);
}

// cards: 5 (three players) or 6 (two players)
function bestDiscard(cards, myCrib, trials = 3000) {
  const unseen = DECK.filter(c => !cards.includes(c));
  const results = combos(cards, cards.length - 4).map(toss => {
    const keep = cards.filter(c => !toss.includes(c));
    const hand = unseen.reduce((t, cut) => t + score(keep, cut).total, 0) / unseen.length;
    let crib = 0;
    const pool = [...unseen];
    for (let t = 0; t < trials; t++) {
      const need = 5 - toss.length;
      for (let i = 0; i < need; i++) {
        const j = i + Math.floor(Math.random() * (pool.length - i));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      crib += score([...toss, ...pool.slice(1, need)], pool[0], true).total;
    }
    crib /= trials;
    return { toss, keep, hand, crib, value: myCrib ? hand + crib : hand - crib };
  });
  return results.sort((a, b) => b.value - a.value);
}

if (typeof module !== "undefined") module.exports = { score, explain, held, bestCuts, bestDiscard, DECK };
