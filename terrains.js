/* One network, three fields. Two of them are shown as a cloth: a line per threat, a thread per institution, as long as
   what it recognises. The third is a year of weekly cases, country by country. Every number comes from tissu.js. */
"use strict";
{
  const { $, nf, pc, fr_, el, press, state } = Page;
  const { cloth, waves, reports } = TISSU;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const THREADS = ["--t1", "--t2", "--t4", "--t5"];
  const FIELDS = { arnaques: "Arnaques", attaques: "Cyberattaques", vagues: "Épidémies" };
  const WHO = { banque: "Banque", colis: "Transport", administration: "État", "télécom": "Télécom", Banque: "Banque", "Opérateur": "Opérateur", "Hôpital": "Hôpital", Administration: "État" };
  const WHAT = {
    banque: ["Fausse banque", "« Votre compte est suspendu »"], colis: ["Faux colis", "« Votre livraison attend un paiement »"], administration: ["Faux service public", "amende, impôt, aide à réclamer"], "télécom": ["Faux télécom", "points, forfait, carte SIM bloquée"],
    Reconnaissance: ["Repérage", "sonder les portes ouvertes"], Analysis: ["Fouille", "chercher un point faible, page par page"], Exploits: ["Faille connue", "profiter d'un défaut déjà publié"], Shellcode: ["Prise de commande", "un petit programme qui ouvre la machine"],
    DoS: ["Saturation", "noyer un service sous les demandes"], Fuzzers: ["Essais au hasard", "envoyer n'importe quoi jusqu'à la panne"], Generic: ["Contre le chiffrement", "casser un secret par essais"], Backdoor: ["Porte dérobée", "revenir sans être vu"], Worms: ["Ver", "se copier de machine en machine"],
  };
  const WAYS = { seul: "Chacun seul", garanti: "Reliés", ouvert: "Reliés, sans garantie" };
  const share = { arnaques: (w) => cloth.arnaques.unseen[w][0], attaques: (w) => cloth.attaques.unseen[w][0], vagues: (w) => waves.seen[w === "seul" ? "seul" : "réseau"] / waves.surges };
  const SAYS = {
    arnaques: { seul: "des arnaques d'un type jamais rencontré sont reconnues par une institution seule.", garanti: "des mêmes arnaques, quand les institutions sont reliées. Et ce qu'un espion pourrait deviner a une limite démontrée.", ouvert: "des mêmes arnaques, sans la garantie. La différence est son prix, et nous le payons." },
    attaques: { seul: "des attaques d'une famille jamais subie sont reconnues par une institution seule.", garanti: "des mêmes attaques, quand les institutions sont reliées, avec la même garantie que pour les arnaques.", ouvert: "des mêmes attaques, sans la garantie : c'est la marge qu'il nous reste à regagner." },
    vagues: { seul: `des poussées de cas sont annoncées par un pays seul : ${waves.seen.seul} sur ${waves.surges}.`, garanti: `des mêmes poussées, quand les pays sont reliés : ${waves.seen["réseau"]} sur ${waves.surges}, avec autant de fausses alertes.` },
  };
  const NOTES = {
    arnaques: () => `${nf(reports)} vrais signalements en anglais, ${nf(cloth.arnaques.per_member)} par institution en moyenne. ${pc(cloth.arnaques.false_alarms.garanti[0], 1)} de fausses alertes. En français, il faut environ 300 arnaques par institution pour y gagner.`,
    attaques: () => `Jeu de test officiel UNSW-NB15 : attaques de laboratoire, de 2015. ${pc(cloth.attaques.false_alarms.garanti[0], 1)} de fausses alertes.`,
    vagues: () => `COVID-19, 54 pays africains, de juillet 2021 à juin 2022. Une semaine calme sur dix est alertée à tort, dans les deux cas.`,
  };

  // Le tissu ---------------------------------------------------------------------------------------------------
  function weave(field) {
    const c = cloth[field], cells = [], role = (e, r) => { e.setAttribute("role", r); return e; };
    const node = role(el("div", `weft-table ${field}`), "table");
    node.setAttribute("aria-label", field === "arnaques" ? "Part des arnaques reconnues, par type et par institution" : "Part des attaques reconnues, par famille et par institution");
    node.append(role(el("div", "weft-row heads-row", role(el("span"), "columnheader"), ...c.members.map((m) => role(el("b", "", WHO[m]), "columnheader"))), "row"),
      ...c.kinds.map((k, j) => role(el("div", "weft-row", role(el("span", "kind", el("b", "", WHAT[k][0]), el("small", "", WHAT[k][1])), "rowheader"), ...c.members.map((m, i) => {
        const cell = role(el("span", c.met[i][j] ? "cross met" : "cross", el("b"), el("i", "", el("u"))), "cell");
        cell.style.setProperty("--t", `var(${THREADS[i]})`);
        cells.push([cell, i, j]);
        return cell;
      })), "row")));
    return { node: el("div", "", node, el("p", "note legend", el("i"), "déjà rencontrée par cette institution")), show(way) {
      for (const [cell, i, j] of cells) {
        const v = c.cells[way][i][j];
        cell.style.setProperty("--v", v);
        cell.firstChild.textContent = nf(100 * v);
        cell.setAttribute("aria-label", `${nf(100 * v)} %${c.met[i][j] ? ", déjà rencontrée" : ""}`);
      }
    } };
  }

  // Une année de vagues ----------------------------------------------------------------------------------------
  const ns = (t, at, text) => { const e = document.createElementNS("http://www.w3.org/2000/svg", t); for (const k in at) e.setAttribute(k, at[k]); if (text) e.textContent = text; return e; };
  function year() {
    const pick = el("select"), svg = ns("svg", { role: "img" }), says = el("p", "country");
    const names = waves.countries.map((c) => c.name).sort((a, b) => a.localeCompare(b, "fr"));
    pick.append(...names.map((n) => { const o = el("option", "", n); o.value = n; return o; }));
    pick.value = state.trial.country;
    const label = el("label", "", "Pays");
    pick.id = `pays-${Math.random().toString(36).slice(2, 8)}`;
    label.htmlFor = pick.id;
    const node = el("div", "year", el("div", "field", label, pick), svg, el("p", "note keys", el("span", "", el("i", "k1"), "les cas vont au moins doubler en deux semaines"), el("span", "", el("i", "k2"), "alerte juste"), el("span", "", el("i", "k3"), "fausse alerte")), says);
    let way = "seul";
    function draw() {
      const c = waves.countries.find((x) => x.name === state.trial.country), W = Math.max(300, svg.clientWidth || 640), narrow = W < 520, H = 284, top = 24, base = 176, left = narrow ? 0 : 92, n = c.cases.length, step = (W - left) / n, high = Math.max(...c.cases, 1);
      const x = (k) => left + k * step, kids = [];
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      [...c.ahead].forEach((a, k) => { if (a === "1") kids.push(ns("rect", { x: x(k), y: top, width: step + 0.5, height: base - top, class: "ahead" })); });
      c.cases.forEach((v, k) => kids.push(ns("rect", { x: x(k) + step * 0.12, y: base - ((base - top - 4) * v) / high, width: step * 0.76, height: ((base - top - 4) * v) / high, class: "cases" })));
      kids.push(ns("line", { x1: left, x2: W, y1: base, y2: base, class: "axis" }), ns("text", { x: left, y: 13, class: "small" }, fr_(`${nf(high)} cas en une semaine, au plus haut`)));
      const first = new Date(`${waves.first}T00:00:00Z`);
      for (let k = 0, last = -1; k < n; k++) {
        const d = new Date(first.getTime() + 7 * 864e5 * k), m = d.getUTCMonth();
        if (m !== last && (!narrow || m % 3 === 0) && k < n - 2) kids.push(ns("text", { x: x(k), y: base + 17, class: "small" }, d.toLocaleDateString("fr-FR", { month: "short", timeZone: "UTC" })));
        if (k === 0 || (m === 0 && m !== last)) kids.push(ns("text", { x: x(k), y: base + 33, class: "small" }, String(d.getUTCFullYear())));
        last = m;
      }
      [["seul", "Pays seul"], ["réseau", "En réseau"]].forEach(([key, name], r) => {
        const y = base + 48 + r * 27, on = (way === "seul") === (key === "seul");
        kids.push(ns("text", { x: 0, y: narrow ? y + 2 : y + 13, class: `row-name${on ? " on" : ""}` }, name));
        [...c[key]].forEach((a, k) => { if (a === "1") kids.push(ns("rect", { x: x(k) + 0.5, y: narrow ? y + 6 : y, width: Math.max(3, step - 1.5), height: narrow ? 12 : 17, rx: 2, class: `alarm${c.ahead[k] === "1" ? " right" : ""}${on ? " on" : ""}` })); });
      });
      svg.replaceChildren(...kids);
      const alone = c.seen[0], net = c.seen[1], s = c.surges, all = (v) => (v === 0 ? "aucune" : v === s && s > 1 ? "toutes" : nf(v));
      const text = `${c.name} : ${nf(s)} poussée${s > 1 ? "s" : ""}. Seul, ${all(alone)} annoncée${alone > 1 ? "s" : ""} ; en réseau, ${all(net)}. Fausses alertes : ${nf(c.false[0])} semaine${c.false[0] > 1 ? "s" : ""} seul, ${nf(c.false[1])} en réseau.`;
      says.textContent = fr_(text);
      svg.setAttribute("aria-label", text);
    }
    pick.addEventListener("change", () => { state.trial.country = pick.value; draw(); });
    addEventListener("resize", draw);
    return { node, show(w) { way = w; pick.value = state.trial.country; draw(); } };
  }

  // L'essai : un terrain, deux façons d'apprendre --------------------------------------------------------------
  state.trial ??= { field: "arnaques", country: "Burkina Faso" };
  const drawn = [];
  function trial(box, fields, ways) {
    let field = fields.includes(state.trial.field) ? state.trial.field : fields[0], way = "seul", touched = false, running = 0, shown = 0;
    const parts = Object.fromEntries(fields.map((f) => [f, f === "vagues" ? year() : weave(f)]));
    const number = el("b"), text = el("p"), note = el("p", "note");
    const seg = (names, now, act) => el("div", "seg", ...Object.entries(names).map(([k, name]) => { const b = press(name, "", () => act(k)); b.dataset.k = k; return b; }));
    const tabs = fields.length > 1 ? seg(Object.fromEntries(fields.map((f) => [f, FIELDS[f]])), field, (f) => { field = state.trial.field = f; way = "seul"; touched = false; show(); later(); }) : null;
    const pick = seg(Object.fromEntries(ways.map((w) => [w, WAYS[w]])), way, (w) => { touched = true; way = w; show(); });
    tabs?.setAttribute("role", "group"); tabs?.setAttribute("aria-label", "Terrain");
    pick.setAttribute("role", "group"); pick.setAttribute("aria-label", "Comment elles apprennent");
    const show = () => {
      for (const f of fields) parts[f].node.hidden = f !== field;
      for (const [group, now] of [[tabs, field], [pick, way]]) for (const b of group?.children ?? []) b.setAttribute("aria-pressed", String(b.dataset.k === now));
      if (field === "vagues" && way === "ouvert") way = "garanti";
      const goal = share[field](way), from = shown, t0 = performance.now(), turn = ++running;
      parts[field].show(way);
      text.replaceChildren(el("span", "heard", `${pc(goal)} `), fr_(SAYS[field][way]));      // read aloud once, not at every step of the climb
      note.textContent = fr_(NOTES[field]());
      shown = goal;
      const tick = (t) => { const k = calm ? 1 : Math.min(1, (t - t0) / 700), v = from + (goal - from) * (1 - (1 - k) ** 3); if (turn !== running) return; number.textContent = pc(v); if (k < 1) requestAnimationFrame(tick); };
      number.textContent = pc(calm || !box.offsetParent ? goal : from);
      if (!calm && box.offsetParent) requestAnimationFrame(tick);
    };
    /* once, by itself, so that the effect is seen without looking for a button */
    const later = () => { const now = field; if (!calm) setTimeout(() => { if (!touched && now === field && way === "seul" && box.offsetParent) { way = ways[1]; show(); } }, 1700); };
    box.append(el("div", "trial-top", ...(tabs ? [tabs] : []), pick), el("div", "loom", el("div", "", ...fields.map((f) => parts[f].node)), el("div", "outcome", el("p", "count", number), text, note)));
    number.parentNode.setAttribute("aria-hidden", "true");
    text.setAttribute("aria-live", "polite");
    show();
    let first = true;
    drawn.push(() => { if (!box.offsetParent) return; show(); if (first) { first = false; later(); } });
  }
  trial($("essai"), ["arnaques", "attaques", "vagues"], ["seul", "garanti"]);
  trial($("trial-arnaques"), ["arnaques"], ["seul", "garanti", "ouvert"]);
  trial($("trial-attaques"), ["attaques"], ["seul", "garanti", "ouvert"]);
  trial($("trial-epidemies"), ["vagues"], ["seul", "garanti"]);
  $("home-bound").textContent = pc(TISSU.bound, 1);
  const visit = () => requestAnimationFrame(() => drawn.forEach((f) => f()));
  addEventListener("hashchange", visit);
  visit();
}
