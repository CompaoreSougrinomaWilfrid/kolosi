/* Linking weak signals into one decision. Twin of src/fedbridge/chain.py: exact arithmetic, no simulation. */
"use strict";
const Chaine = (() => {
  /* false alarms raised for each scam caught by one detector, one scam in `prior` transfers */
  const alone = (caught, falseAlarm, prior) => (falseAlarm * (prior - 1)) / caught;
  const points = (s) => 10 * Math.log10(s.scam / s.ordinary);

  /* every combination of signals: [which ones, share of scams, share of ordinary transfers] */
  function patterns(signals, atypical = 0) {
    let out = [[[], 1, 1 - atypical, atypical]];
    for (const s of signals) {
      const worst = Math.min(0.5, 10 * s.ordinary);
      out = [...out.map(([on, a, b, c]) => [on, a * (1 - s.scam), b * (1 - s.ordinary), c * (1 - worst)]),
        ...out.map(([on, a, b, c]) => [[...on, s.id], a * s.scam, b * s.ordinary, c * worst])];
    }
    return out.map(([on, a, b, c]) => [on, a, b + c]);
  }

  /* largest share of scams caught without passing `perScam` false alarms for each one */
  function best(signals, prior, perScam, atypical = 0) {
    let caught = 0, wrong = 0;
    const chosen = [];
    const text = (on) => on.join("\u0000");
    const rows = patterns(signals, atypical).sort((x, y) => y[1] / y[2] - x[1] / x[2] || (text(x[0]) < text(y[0]) ? -1 : 1));
    for (const [on, a, b] of rows) {
      if (!on.length || (wrong + b) * (prior - 1) > perScam * (caught + a)) break;
      caught += a; wrong += b; chosen.push(on);
    }
    return { caught, falsePerScam: caught ? (wrong * (prior - 1)) / caught : 0, alarmsPerMillion: 1e6 * (caught / prior + wrong * (1 - 1 / prior)), patterns: chosen };
  }

  function weigh(signals, present, prior) {
    const total = signals.filter((s) => present.includes(s.id)).reduce((sum, s) => sum + points(s), 0);
    const odds = 10 ** (total / 10) / (prior - 1);
    return { points: total, chance: odds / (1 + odds) };
  }
  return { alone, points, patterns, best, weigh };
})();
if (typeof module !== "undefined") module.exports = Chaine;
