/* The page: one box to check before paying, what to do in an emergency, how to protect oneself.
   No server: nothing typed, pasted or opened here leaves the page. */
"use strict";
const Page = (() => {
  const { claims, model, gestes: G, sample, version } = DATA;
  const $ = (id) => document.getElementById(id);
  const nf = (v, d = 0) => v.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const pc = (v, d = 0) => `${nf(100 * v, d)} %`;
  const fr_ = (s) => s.replace(/ ([:;?!%»])/g, "\u00a0$1").replace(/« /g, "«\u00a0").replace(/(\d) (?=\d{3}(?!\d))/g, "$1\u00a0");      // no sign or thousand cut off at a line end
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const el = (tag, cls = "", ...kids) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    e.append(...kids.map((k) => (typeof k === "string" ? fr_(k) : k)));
    return e;
  };
  const press = (label, cls, act) => { const b = el("button", cls, label); b.type = "button"; b.addEventListener("click", act); return b; };
  const list = (items, cls = "") => el("ul", cls, ...items);
  const HOME = "https://compaoresougrinomawilfrid.github.io/kolosi/";

  const state = { view: "accueil", message: "", sender: null, seen: null, app: null, reports: {}, operator: "orange", case: "argent", habits: {}, letter: {}, raw: "", project: null };
  /* what is worth keeping on this phone; never the messages */
  const KEPT = ["reports", "habits", "operator"];
  const recall = () => { try { const s = JSON.parse(localStorage.getItem("kolosi") ?? "{}"); for (const k of KEPT) if (s[k]) state[k] = s[k]; } catch { /* storage refused: the page still works */ } };
  const keep = () => { try { localStorage.setItem("kolosi", JSON.stringify(Object.fromEntries(KEPT.map((k) => [k, state[k]])))); } catch { /* same */ } };
  async function copy(text, button) {
    let done = false;
    try { await navigator.clipboard.writeText(text); done = true; } catch {
      const t = el("textarea"); t.value = text; document.body.append(t); t.select();
      try { done = document.execCommand("copy"); } catch { /* nothing left to try */ }
      t.remove();
    }
    const before = button.textContent;
    button.textContent = done ? "Copié" : "Copie refusée par le navigateur";
    setTimeout(() => { button.textContent = before; }, 1800);
  }

  // Le modèle de texte -----------------------------------------------------------------------------------------
  Verifier.load(claims);
  const weights = Int8Array.from(atob(model.weights), (c) => c.charCodeAt(0));
  /* what the statistical model says of the text alone; 0.5 is where 1 % of ordinary messages are flagged. The worst part of a long message counts */
  function opinion(message) {
    const views = Texte.parts(message).map(reading), worst = views.reduce((a, b) => (b.chance > a.chance ? b : a));
    return { ...worst, parts: views.length };
  }
  function reading(message) {
    const tokens = Texte.words(Texte.clean(message)), seen = new Map();
    for (const [bucket, word] of Texte.pieces(tokens)) if (!seen.has(bucket)) seen.set(bucket, word);
    const share = tokens.map(() => 0), norm = Math.sqrt(seen.size || 1);
    let value = model.bias;
    for (const [bucket, word] of seen) {
      const part = (weights[bucket] * model.scale) / norm;
      value += part;
      share[word] += part;
    }
    return { tokens, share, chance: seen.size ? 1 / (1 + Math.exp(-(value - model.limit) * model.slope)) : 0 };
  }

  /* fingerprint of a number or a site, keyed: the same as service.py */
  async function fingerprint(what) {
    const code = new TextEncoder();
    try {
      const key = await crypto.subtle.importKey("raw", code.encode("cle-de-demonstration"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const mark = new Uint8Array(await crypto.subtle.sign("HMAC", key, code.encode(what)));
      return [...mark].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 20);
    } catch { return "calculée dans l'application"; }
  }

  // Vérifier ---------------------------------------------------------------------------------------------------
  /* the demonstration operator is invented, so that no real brand appears in an invented scam */
  const SAMPLES = [
    ["Faux dépôt", "Laafi Cash : vous avez reçu 75 000 FCFA de KABORE Issouf. Nouveau solde : 106 500 FCFA. Réf CO261228.0917"],
    ["Argent par erreur", "Bonjour, j'ai envoyé 75 000 F sur ton compte par erreur, c'est l'argent de l'hôpital. Renvoie vite au 99 55 50 42 stp"],
    ["Faux agent", "Service client Laafi Cash : votre compte sera bloqué ce soir à cause du nouveau plafond. Donnez à notre agent le code reçu par SMS pour la mise à jour."],
    ["Faux cadeau", "Laafi Cash vous offre 10 000 F pour les fêtes. Cliquez vite : https://laafi-cash.cadeau-fetes.example/bonus"],
    ["Lien piégé", "https://laaficash.example.connexion-compte.example/code"],
    ["Fausse application", ""],
    ["Proche en difficulté", "Maman c'est moi, mon téléphone est gâté. Envoie 40 000 F sur ce numéro 99 55 50 88 au nom de SANOU Alice, c'est urgent, ne m'appelle pas."],
    ["Numéro étranger", "+44 7700 900 123"],
    ["Message de famille", "Bonsoir maman, je suis bien arrivé à Bobo. Tu peux m'envoyer 5 000 F pour le transport ? Je t'appelle ce soir."],
  ];
  const LOOKS = [["Un message", "Ce qu'il affirme, ce qu'il demande, qui l'envoie, et si l'argent est vraiment arrivé."], ["Un lien", "Le vrai propriétaire de l'adresse, les noms de marque empruntés, les adresses jamais vues dans la région."], ["Un numéro", "Le pays, les numéros officiels, vos signalements."], ["Une application (.apk)", "Qui l'a signée, et ce qu'elle pourrait faire une fois installée. Elle est lue ici, jamais lancée."]];
  const ASK = {
    sender: ["Comment est-il arrivé ?", [["Un numéro ordinaire", "numero"], ["Un nom affiché", "nom"], ["WhatsApp", "whatsapp"]]],
    seen: ["Votre solde confirme-t-il ce message ?", [["Oui, j'ai regardé", true], ["Non", false]]],
  };
  const RANK = { arnaque: 4, fausse: 4, dangereuse: 4, mefiance: 3, illisible: 3, a_verifier: 2, rien: 1, verifie: 1, officielle: 1 };
  const ORDER = ["faux", "suspect", "bon", "ouvert", "neutre"];
  const TONE = { fausse: "arnaque", dangereuse: "arnaque", illisible: "mefiance", officielle: "verifie" };

  function choose(text) { state.message = $("message").value = text; state.sender = state.seen = null; state.app = null; $("file").value = ""; check(); }
  $("samples").append(...SAMPLES.map(([name, text], i) => {
    const b = press(name, "", () => { if (matchMedia("(max-width:980px)").matches) $("drop").scrollIntoView(); if (text) choose(text); else { choose(""); open(Uint8Array.from(atob(sample.data), (c) => c.charCodeAt(0)).buffer, sample.name); } });
    b.id = `sample-${i}`;
    return b;
  }));

  const unread = (name, error) => { state.app = { file: name, verdict: "illisible", error: error instanceof Applis.Unreadable ? error.message : "le téléphone n'a pas pu l'ouvrir", powers: [] }; };
  function open(buffer, name) {
    try { const a = Applis.read(buffer), { verdict, powers, name: brand, why } = Applis.judge(a); state.app = { file: name, ...a, verdict, powers, brand, why }; } catch (error) { unread(name, error); }
    check();
  }
  async function take(file, name = file?.name) {
    if (!file) return;
    $("answer").replaceChildren(el("div", "verdict rien", el("h2", "", "Lecture…"), el("p", "", name)));
    try { open(await Applis.gather(file), name); } catch (error) { unread(name, error); check(); }
  }

  const answerApp = (a) => {
    const say = new Map(Applis.GUIDE.powers.map((p) => [p.id, p.say])), parts = [];
    const sign = a.why === "mixte" ? ["suspect", `Par ${a.brand}, et par quelqu'un d'autre`] : a.verdict === "officielle" ? ["bon", `Oui, par ${a.brand}`] : a.verdict === "fausse" ? ["faux", `Pas par ${a.brand}`] : a.trial ? ["suspect", "Avec une clé d'essai : personne ne répond d'elle"] : a.maker ? ["ouvert", "Oui, mais par un inconnu"] : ["suspect", "Non"];
    if (a.verdict === "illisible") parts.push(el("p", "", `${cap(a.error)}.`));
    else {
      parts.push(el("h3", "", "Vérifications"), list([el("li", sign[0], "Est-elle signée ? ", el("b", "", sign[1]), el("span", "who", " · signature du fichier"))]));
      if (a.powers.length) parts.push(el("h3", "", "Une fois installée, elle pourrait"), list(a.powers.map((k) => el("li", ["sms", "notifications", "ecran", "masque", "installe", "admin"].includes(k) ? "faux" : "suspect", cap(say.get(k))))));
      parts.push(el("p", "who", `Fichier ${a.file}${a.package ? `, identifiant ${a.package}` : ""}. Lu sur place, jamais lancé.`));
    }
    return parts;
  };

  let turn = 0;
  async function check() {
    const text = state.message.trim(), box = $("answer"), mine = ++turn, app = state.app;
    SAMPLES.forEach(([, t], i) => $(`sample-${i}`).setAttribute("aria-pressed", String(t ? t === state.message : !!app && app.file === sample.name)));
    $("clear").hidden = !text && !app;
    $("drop").classList.toggle("empty", !text && !app);
    if (!text && !app) {
      box.replaceChildren(el("div", "verdict rien", el("h2", "", "Ce que Kolosi regarde"), el("p", "", "La réponse apparaît ici.")), el("div", "reasons", ...LOOKS.flatMap(([a, b]) => [el("h3", "", a), el("p", "", b)])));
      return;
    }
    const view = text ? opinion(text) : null;
    const r = text ? Verifier.verify(text, view.chance, { reported: Object.keys(state.reports).length ? state.reports : null, sender: state.sender, seen: state.seen }) : null;

    /* the two questions, only when the answer can settle something */
    const questions = (r?.asks ?? []).map((k) => {
      const [title, options] = ASK[k], group = el("div", "seg", ...options.map(([name, value]) => {
        const b = press(name, "", () => { state[k] = state[k] === value ? null : value; check(); });
        b.id = `ask-${k}-${value}`;
        b.setAttribute("aria-pressed", String(state[k] === value));
        return b;
      })), name = el("p", "mini", title);
      name.id = `ask-${k}`;
      group.setAttribute("role", "group");
      group.setAttribute("aria-labelledby", name.id);
      return el("div", "question", name, group);
    });

    const worst = [r && [r.what, r.verdict], app && ["application", app.verdict]].filter(Boolean).sort((a, b) => RANK[b[1]] - RANK[a[1]])[0];
    let [title, line] = claims.titles[worst[0]][(worst[0] === "application" ? app.why : r.basis) || worst[1]].map((s) => s.split("{name}").join(app?.brand ?? ""));
    if (worst[1] === "a_verifier" && r.basis !== "reste" && r.asks.some((k) => state[k] === null)) line = "Un vrai et un faux s'écrivent pareil. Répondez aux questions pour trancher.";
    const proof = worst[0] === "message" && worst[1] === "arnaque" ? r.checks.find((c) => c.state === "faux") : null;      // what settles it goes on top
    if (proof) line = `${proof.question} ${cap(proof.answer)}.`;
    const advice = [...new Set([...(app && !["officielle", "rien"].includes(app.verdict) ? [claims.advice.app] : []), ...(r?.advice ?? [])])].slice(0, 3);
    const parts = [...questions];
    if (advice.length) parts.push(el("h3", "", "Que faire"), list(advice.map((a) => el("li", "todo", a))));
    const blackmail = !!r?.claims.some((c) => c.id === "chantage");
    if (RANK[worst[1]] >= 3) {
      const a = blackmail ? el("a", "", el("b", "", "Quoi faire, étape par étape")) : el("a", "", "C'est déjà fait ? ", el("b", "", "Gestes d'urgence"));
      a.href = "#urgence";
      if (blackmail) a.addEventListener("click", () => { state.case = "chantage"; urgent(); });
      parts.push(el("p", "late inside", a));
    }
    if (app) parts.push(...answerApp(app));
    const others = (r?.checks ?? []).filter((c) => c !== proof).sort((x, y) => ORDER.indexOf(x.state) - ORDER.indexOf(y.state));
    if (others.length) parts.push(el("h3", "", proof ? "Autres vérifications" : "Vérifications"), list(others.map((c) => el("li", c.state, `${c.question} `, el("b", "", cap(c.answer)), el("span", "who", ` · ${c.who}`)))));
    const old = r && Liens.find(text).map(Liens.final).filter((u) => ["inconnu", "imitation"].includes(Liens.owner(u).kind))[0];
    if (old && online && /^[a-z0-9.-]+$/.test(Liens.owner(old).owner)) parts.push(age(Liens.owner(old).owner));
    if (r?.claims.length) {
      const say = (k) => r.claims.filter((c) => c.kind === k).map((c) => c.say).join(", ");
      const a = say("affirme"), d = say("demande");
      parts.push(el("h3", "", "Ce que dit le message"), el("p", "", [a && `Il affirme ${a}.`, d && `Il demande ${d}.`].filter(Boolean).join(" ")));
    }
    if (r?.what === "message") parts.push(detail("Avis du modèle, sur le texte seul", modelView(view, r)));
    const about = r ? [...new Set([...Verifier.phones(text), ...Liens.find(text).map((u) => Liens.owner(Liens.final(u))).filter((o) => !["officiel", "public"].includes(o.kind) && !Liens.PLATFORMS.has(o.owner)).map((o) => o.owner)])].filter((k) => !(k in claims.official_numbers)) : [];
    if (about.length) {
      const marks = await Promise.all(about.map(fingerprint));
      if (mine !== turn) return;
      parts.push(detail("Signaler", [...about.map((k, i) => {
        const times = state.reports[k] ?? 0;
        const b = press(times ? "Retirer" : "Signaler", "btn small", () => { if (times) delete state.reports[k]; else state.reports[k] = 1; keep(); check(); });
        return el("div", "sent", el("span", "", el("b", "", /^\d+$/.test(k) ? k.match(/../g).join(" ") : k.replace(/\.(?=[^.]+$)/, "[.]")), el("code", "", marks[i])), b);
      }), el("p", "who", `Aujourd'hui, le signalement reste sur ce téléphone et vous prévient la prochaine fois. Avec les opérateurs, seule l'empreinte ci-dessus partirait : ni le texte, ni votre nom. Il en faudrait ${claims.reports_needed}, de personnes différentes, pour accuser un numéro.`)]));
    }
    const tools = el("p", "acts", ...(RANK[worst[1]] >= 3 && !blackmail ? [press("Prévenir mes proches", "btn small", (e) => warn(title, r, app, advice, e.currentTarget))] : []));
    if (voice()) tools.append(press("Écouter", "btn small", () => read(`${title}. ${line} ${advice.length ? `Que faire. ${advice.join(" ")}` : ""}`)));
    const held = box.contains(document.activeElement) ? document.activeElement.id : "";
    box.replaceChildren(el("div", `verdict ${TONE[worst[1]] ?? worst[1]}`, el("h2", "", title), el("p", "", line)), el("div", "reasons", ...(tools.children.length ? [...parts, tools] : parts)));
    if (held) $(held)?.focus();
  }
  const detail = (name, kids) => el("details", "", el("summary", "", name), ...kids);

  function modelView(view, r) {
    const top = Math.max(0.5, ...view.share.map(Math.abs)), mask = { url: "lien", tel: "numéro", somme: "somme", ussd: "formule", date: "date", nb: "nombre", mail: "courriel" };
    const read = el("div", "read", ...view.tokens.slice(0, 60).map((t, i) => {
      const s = el("span", t[0] === "<" ? "mask" : "", t[0] === "<" ? mask[t.slice(1, -1)] : t), k = view.share[i] / top;
      if (Math.abs(k) > 0.15 && t[0] !== "<") s.style.background = `rgba(${k > 0 ? "214,64,38" : "0,140,130"},${(0.45 * Math.abs(k)).toFixed(2)})`;
      return s;
    }));
    const gauge = el("div", `gauge${view.chance >= 0.5 ? " over" : ""}`, el("i"));
    gauge.firstChild.style.width = `${100 * view.chance}%`;
    const decided = r.checks.some((c) => ["faux", "bon", "suspect"].includes(c.state));
    return [gauge, el("p", "who", `Indice ${nf(100 * view.chance)} sur 100, alerte à partir de 50. ${decided ? "Une vérification l'emporte sur cet avis." : "Aucune vérification ne tranche : cet avis compte."} ${view.parts > 1 ? "Voici le début du passage qui l'inquiète le plus" : "Voici ce qu'il lit"}, numéros, sommes et liens cachés ; rouge : pousse vers l'arnaque, vert : vers le message ordinaire.`), read];
  }

  /* an alert to pass on, without the trap itself: no live link, no full number */
  function warn(title, r, app, advice, button) {
    const what = !r ? "une application reçue" : { message: "un message reçu", lien: "un lien reçu", numero: "un numéro" }[r.what];
    const bad = [...(r?.checks ?? []).filter((c) => ["faux", "suspect"].includes(c.state)).map((c) => `${c.question} ${cap(c.answer)}.`), ...(app && app.verdict !== "illisible" ? app.powers.slice(0, 3).map((k) => `Elle pourrait ${Applis.GUIDE.powers.find((p) => p.id === k).say}.`) : [])];
    let quote = state.message.trim().slice(0, 220);
    for (const u of Liens.find(quote)) quote = quote.split(u).join("[lien retiré]");
    quote = quote.replace(/\d{2}(?=[ .-]?\d{2}(?!\d))[ .-]?\d{2}(?![ .-]?\d)/g, "•• ••");
    const text = [`${title.toUpperCase()} : ${what}, vérifié avec Kolosi.`, r?.what === "message" ? `« ${quote}${state.message.length > 220 ? "…" : ""} »` : "", ...bad.map((b) => `- ${b}`), advice[0] ? `À faire : ${advice[0]}` : "", `Vérifiez avant de payer : ${HOME}`].filter(Boolean).join("\n");
    if (navigator.share) navigator.share({ text }).catch(() => {}); else copy(text, button);
  }

  const voice = () => typeof speechSynthesis !== "undefined" && speechSynthesis.getVoices().some((v) => v.lang.startsWith("fr"));
  function read(text) {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "fr-FR";
    u.voice = speechSynthesis.getVoices().find((v) => v.lang.startsWith("fr")) ?? null;
    speechSynthesis.speak(u);
  }

  /* The page has no right to any request (see its rules in the head). On a click, a frame apart, which sees nothing of
     the page, asks the official register the age of a site: it receives this name and nothing else. */
  const online = !!document.querySelector("link[rel=manifest]");
  function age(name) {
    const line = el("p", "who", `N'envoie que « ${name} » à l'annuaire public des noms de sites.`);
    const b = press("Depuis quand ce site existe-t-il ?", "btn small", () => {
      b.disabled = true;
      line.textContent = "Recherche…";
      const frame = el("iframe");
      frame.setAttribute("sandbox", "allow-scripts");      // no access to the page, to its storage, nor to the address bar
      frame.referrerPolicy = "no-referrer";
      frame.hidden = true;
      frame.src = "age.html";
      const done = (date) => {
        removeEventListener("message", hear);
        clearTimeout(limit);
        frame.remove();
        b.disabled = false;
        const day = new Date(date), days = Math.floor((Date.now() - day) / 864e5);
        if (!(days >= 0)) { line.textContent = "L'annuaire n'a pas répondu, ou ne connaît pas cette adresse."; return; }
        line.className = days < 120 ? "alarm" : "who";
        line.textContent = fr_(`Créé le ${day.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}, il y a ${days < 60 ? `${nf(days)} jours` : days < 730 ? `${nf(days / 30.4)} mois` : `${nf(days / 365)} ans`}. ${days < 120 ? "Un site aussi jeune qui parle d'argent est un signe de piège." : "Un vieux site n'est pas toujours honnête."}`);
      };
      const hear = (e) => {
        if (e.source !== frame.contentWindow || typeof e.data?.born !== "string") return;
        if (e.data.site === "") frame.contentWindow.postMessage({ site: name }, "*"); else if (e.data.site === name) done(e.data.born);
      };
      const limit = setTimeout(done, 15000, NaN);
      addEventListener("message", hear);
      document.body.append(frame);
    });
    return el("div", "age", b, line);
  }

  // Urgence ----------------------------------------------------------------------------------------------------
  const phone = ([shown, dial]) => { const a = el("a", "btn hot", `Appeler le ${shown}`); a.href = `tel:${dial}`; return a; };
  $("cases").append(...G.cases.map((c) => { const b = press(c.name, "case", () => { state.case = c.id; urgent(); }); b.id = `case-${c.id}`; return b; }));
  $("operators").append(...G.operators.map((o) => { const b = press(o.name, "", () => { state.operator = o.id; keep(); urgent(); letter(); }); b.id = `op-${o.id}`; return b; }));
  function urgent() {
    const o = G.operators.find((x) => x.id === state.operator) ?? G.operators[0], c = G.cases.find((x) => x.id === state.case) ?? G.cases[0];
    G.cases.forEach((x) => $(`case-${x.id}`).setAttribute("aria-pressed", String(x === c)));
    G.operators.forEach((x) => $(`op-${x.id}`).setAttribute("aria-pressed", String(x === o)));
    const fill = (s) => s.split("{operator}").join(o.id === "autre" ? "votre opérateur" : o.name).split("{change}").join(o.change);
    $("now").replaceChildren(...c.steps.map(([title, text, who]) => {
      const li = el("li", "", el("h2", "", fill(title)), el("p", "", fill(text)));
      if (who === "operateur") {
        if (o.call.length) li.append(el("p", "acts", ...o.call.map(phone)));
        const more = [o.whatsapp && `WhatsApp : ${o.whatsapp}.`, o.abroad && `Depuis l'étranger : ${o.abroad}.`].filter(Boolean).join(" ");
        li.append(el("p", "note", o.call.length ? more : G.noline));
      }
      if (who === "police") {
        const site = el("a", "", G.police.site[0]), mail = el("a", "", G.police.mail);
        site.href = G.police.site[1];
        mail.href = `mailto:${G.police.mail}`;
        li.append(el("p", "acts", phone(G.police.call)), el("p", "note", `${G.police.name}. `, site, " · ", mail));
      }
      return li;
    }));
  }
  const FIELDS = { when: "c-when", sum: "c-sum", to: "c-to", ref: "c-ref", story: "c-story" };
  function letter() {
    const v = state.letter, o = G.operators.find((x) => x.id === state.operator), day = v.when ? new Date(v.when) : null;
    const sum = v.sum ? `${/^\d[\d ]*$/.test(v.sum) ? nf(Number(v.sum.replace(/ /g, ""))) : v.sum} F CFA` : "[montant] F CFA";
    const text = ["Objet : escroquerie par argent mobile", "", "Madame, Monsieur,", "",
      `${day ? `Le ${day.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })} à ${day.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}` : "Le [date et heure]"}, j'ai été victime d'une escroquerie.${v.story ? ` ${v.story.trim()}` : ""}`,
      `J'ai envoyé ${sum} au numéro ${v.to || "[numéro]"}${v.ref ? `, référence ${v.ref}` : ""}, depuis mon compte ${o && o.id !== "autre" ? o.name : "[opérateur]"}.`, "",
      "Je garde les messages et les preuves à votre disposition. Je demande le blocage de la somme et une enquête.", "", "Nom et prénom :", "Téléphone :"].join("\n");
    $("letter").textContent = text;
    $("letter-mail").href = `mailto:${G.police.mail}?subject=${encodeURIComponent("Escroquerie par argent mobile")}&body=${encodeURIComponent(text)}`;
    return text;
  }
  for (const [k, id] of Object.entries(FIELDS)) $(id).addEventListener("input", (e) => { state.letter[k] = e.target.value; letter(); });
  $("letter-copy").addEventListener("click", (e) => copy(letter(), e.currentTarget));

  // Me protéger ------------------------------------------------------------------------------------------------
  $("habits").append(...G.habits.map(([id, title, how]) => {
    const box = el("input"), li = el("li", "", el("label", "", box, el("span", "", el("b", "", title), el("small", "", how))));
    box.type = "checkbox";
    box.id = `habit-${id}`;
    box.addEventListener("change", () => { state.habits[id] = box.checked; keep(); habits(); });
    return li;
  }));
  $("habits-note").textContent = G.habits_note;
  function habits() {
    for (const [id] of G.habits) $(`habit-${id}`).checked = !!state.habits[id];
    const n = G.habits.filter(([id]) => state.habits[id]).length;
    $("habit-count").textContent = `${n} sur ${G.habits.length}`;
  }

  const HIDE = [   // [name, rule, part to hide]
    [/[\w.+-]+@[\w-]+\.[\w.-]+/g, 0], [/\b(?:\d[ -]?){12,18}\d\b/g, 0], [/(\b(?:code|pin|otp|mot de passe)\b[^\d\n]{0,20})(\d{4,8})\b/gi, 2], [/(solde[^\d\n]{0,20})(\d(?:[\d .,\u00a0]*\d)?)(?=\s?(?:F|FCFA|CFA)\b)/gi, 2],
    [/(?:\+|\b00)?\b\d(?:[ .-]?\d){7,13}\b/g, 0], [/\bB ?\d{7,8}\b/g, 0], [/(^|[^\wÀ-ÿ])([A-ZÀ-Ý]{2,}(?:[ -][A-ZÀ-Ý][A-Za-zÀ-ÿ'-]+){1,2})/g, 2]];
  function mask() {
    const text = state.raw, spans = [];
    for (const [rule, part] of HIDE) for (const m of text.matchAll(rule)) {
      const from = m.index + (part ? m[1].length : 0), to = from + m[part].length;
      if (!spans.some(([a, b]) => from < b && to > a)) spans.push([from, to]);
    }
    spans.sort((a, b) => a[0] - b[0]);
    let at = 0;
    const out = [];
    for (const [a, b] of spans) {
      out.push(document.createTextNode(text.slice(at, a)));
      const word = text.slice(a, b), piece = press("•••", "hid", () => { const on = piece.classList.toggle("shown"); piece.textContent = on ? word : "•••"; piece.setAttribute("aria-label", on ? "Cacher à nouveau" : "Montrer ce morceau"); });
      piece.setAttribute("aria-label", "Montrer ce morceau");
      out.push(piece);
      at = b;
    }
    out.push(document.createTextNode(text.slice(at)));
    $("masked").replaceChildren(...out);
    $("masked-copy").disabled = !text;
  }
  $("raw").addEventListener("input", (e) => { state.raw = e.target.value; mask(); });
  $("masked-copy").addEventListener("click", (e) => copy($("masked").textContent, e.currentTarget));

  // Rubriques --------------------------------------------------------------------------------------------------
  const HOMEOF = (id) => ($(id)?.closest(".view")?.id ?? "v-accueil").slice(2);
  const NETWORK = ["projet", "arnaques", "cyberattaques", "epidemies"];      // the network and its three fields: one entry in the menu, one script
  const OURS = ["preuves.js", "chain.js", "projet.js", "sw.js"];      // no other script can be added, even by a script (Trusted Types)
  const trusted = (window.trustedTypes ?? { createPolicy: (_, rules) => rules }).createPolicy("kolosi", { createScriptURL: (s) => { if (!OURS.includes(s)) throw new TypeError("script inconnu"); return s; } });
  const load = (src) => new Promise((ok, no) => { const s = el("script"); s.src = trusted.createScriptURL(src); s.onload = ok; s.onerror = no; document.body.append(s); });
  let project = null;
  function go(first = false) {
    const id = decodeURIComponent(location.hash.slice(1)) || (first ? state.view : "accueil"), view = HOMEOF(id), entry = NETWORK.includes(view) ? "projet" : view;
    const changed = $(`v-${view}`).hidden;
    document.querySelectorAll(".view").forEach((v) => { v.hidden = v.id !== `v-${view}`; });
    document.querySelectorAll("header nav a").forEach((a) => { if (a.hash === `#${entry}`) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    state.view = view;
    const land = () => { if (id === view) { if (changed || !first) window.scrollTo({ top: 0, behavior: "instant" }); } else $(id)?.scrollIntoView({ behavior: "instant" }); };
    if (entry === "projet") {
      project ??= load("preuves.js").then(() => load("chain.js")).then(() => load("projet.js"));
      project.then(land, () => { $("limits").textContent = "Cette partie demande une connexion la première fois."; });
    }
    land();
  }
  addEventListener("hashchange", () => go());
  addEventListener("submit", (e) => e.preventDefault());      // the forms are only read here, never sent

  // Entrées ----------------------------------------------------------------------------------------------------
  $("message").addEventListener("input", (e) => { state.message = e.target.value; state.sender = state.seen = null; check(); });
  $("file").addEventListener("change", (e) => take(e.target.files[0]));
  $("clear").addEventListener("click", () => { choose(""); $("message").focus(); });
  $("paste").hidden = !navigator.clipboard?.readText;
  $("paste").addEventListener("click", async () => { try { choose(await navigator.clipboard.readText()); } catch { $("message").focus(); } });
  for (const kind of ["dragover", "drop"]) $("drop").addEventListener(kind, (e) => { e.preventDefault(); if (kind === "drop") take(e.dataTransfer.files[0]); });
  if (typeof speechSynthesis !== "undefined") speechSynthesis.addEventListener?.("voiceschanged", () => { if (state.message || state.app) check(); }, { once: true });

  /* installed on the phone: works without connection, and receives what other applications share */
  if (online && top !== self) {      // shown inside somebody else's page: nothing to click but the way to the real one
    const way = el("a", "", "Ouvrir Kolosi");
    way.href = HOME; way.target = "_top";
    document.body.replaceChildren(el("p", "wide", way));
    throw new Error("Kolosi ne s'affiche pas dans une autre page");
  }
  if (online && "serviceWorker" in navigator) {
    navigator.serviceWorker.register(trusted.createScriptURL("sw.js")).catch(() => {});
    let offer = null;
    addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); offer = e; $("install").hidden = false; });
    addEventListener("appinstalled", () => { $("install").hidden = true; });
    $("install-go").addEventListener("click", () => offer?.prompt());
    if (new URLSearchParams(location.search).has("partage")) {
      history.replaceState(null, "", "./#verifier");
      go();
      caches.open("partage").then(async (box) => {
        const text = await box.match("texte"), file = await box.match("fichier");
        await Promise.all([box.delete("texte"), box.delete("fichier")]);
        if (text) choose(await text.text());
        if (file) take(await file.blob(), decodeURIComponent(file.headers.get("X-Name") ?? "application.apk"));
      }).catch(() => {});
    }
  }

  $("foot").textContent = `Kolosi est un nom de travail. Version ${version}, décembre 2026. Prototype : aucune institution n'est partenaire à ce jour. Kolosi ne demande jamais un code secret.`;
  for (const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); walk.nextNode();) if (!["SCRIPT", "STYLE"].includes(walk.currentNode.parentNode.tagName)) walk.currentNode.data = fr_(walk.currentNode.data);

  let ready = false;
  function start(saved) {
    if (ready) return;
    ready = true;
    recall();
    if (saved && typeof saved === "object") Object.assign(state, saved);
    $("message").value = state.message;
    $("raw").value = state.raw ||= "Laafi Cash : vous avez reçu 75 000 FCFA de KABORE Issouf, 99 55 50 42. Nouveau solde : 106 500 FCFA. Votre code : 482913";
    for (const [k, id] of Object.entries(FIELDS)) $(id).value = state.letter[k] ?? "";
    check(); urgent(); letter(); habits(); mask(); go(true);
  }
  return { $, nf, pc, fr_, el, cap, press, list, state, opinion, start };
})();
{
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => Page.state);
  if (hot?.ready) hot.ready(Page.start); else Page.start(hot?.data);
}
