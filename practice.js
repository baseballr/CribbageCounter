// Practice mode: deal a random hand, guess the points, then see the breakdown.
(() => {
  const el = id => document.getElementById(id);
  const load = () => { try { return JSON.parse(localStorage.getItem("practice")) || {}; } catch { return {}; } };
  const stats = { streak: 0, best: 0, right: 0, total: 0, ...load() };
  let deal;

  function cardEl(card, isCut) {
    const d = document.createElement("div");
    d.className = "slot full" + (red(card) ? " red" : "") + (isCut ? " cut" : "");
    d.textContent = show(card);
    return d;
  }

  function showStats() {
    el("pStats").textContent = `Streak ${stats.streak} · Best ${stats.best} · ${stats.right} of ${stats.total} right`;
  }

  function newHand() {
    const deck = [...DECK];
    for (let i = 0; i < 5; i++) {
      const j = i + Math.floor(Math.random() * (deck.length - i));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    deal = { hand: deck.slice(0, 4), cut: deck[4], crib: Math.random() < 0.25, done: false };
    el("pKind").textContent = deal.crib ? "This is a crib" : "This is a hand";
    el("pSlots").replaceChildren(...deal.hand.map(c => cardEl(c)), cardEl(deal.cut, true));
    el("pGuess").value = "";
    el("pResult").textContent = "";
    el("pHow").replaceChildren();
    el("pCheck").textContent = "Check";
    showStats();
  }

  el("pForm").onsubmit = e => {
    e.preventDefault();
    if (deal.done) return newHand();
    const guess = el("pGuess").value.trim();
    if (guess === "") return;
    const items = explain(deal.hand, deal.cut, deal.crib);
    const answer = items.reduce((t, x) => t + x.points, 0);
    const right = Number(guess) === answer;
    deal.done = true;
    stats.total++;
    stats.right += right;
    stats.streak = right ? stats.streak + 1 : 0;
    stats.best = Math.max(stats.best, stats.streak);
    try { localStorage.setItem("practice", JSON.stringify(stats)); } catch {}
    el("pResult").textContent = right ? `Correct! ${answer} points.` : `Not quite. It's ${answer} points.`;
    renderHow(items, el("pHow"));
    el("pCheck").textContent = "Next hand";
    el("pGuess").blur();
    showStats();
  };

  el("practiceTab").onclick = () => {
    el("main").hidden = true;
    el("practice").hidden = false;
    for (const id of ["count", "discard"]) el(id).setAttribute("aria-pressed", false);
    el("practiceTab").setAttribute("aria-pressed", true);
    if (!deal) newHand();
  };
})();
