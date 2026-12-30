/* The network and its three fields: the guarantee, the scams (one attacker behind six brands, the chain, the measures, the
   calculator), the attacks on computers, the epidemics, the pilot.
   Loaded only when that part is opened. No measured number is typed here: they all come from preuves.js. */
"use strict";
{
  const { $, nf, pc, fr_, el, cap, opinion, state } = Page;
  const { chain, measured: M, traps: T, replay, facts } = PREUVES;
  const from = (id) => {
    const i = facts.sources.findIndex((s) => s.id === id);
    const a = el("a", "", `source ${i + 1}`);
    a.href = facts.sources[i].url;
    a.title = facts.sources[i].title;
    return a;
  };
  const S = state.project ??= { members: { telephone: true, telecom: true, emetteur: true, receveur: true, liste: true }, prior: Math.log10(chain.prior), tolerance: String(chain.false_per_scam), preset: "burkina", ops: null, loss: null, price: facts.price, stopped: null };

  // Le problème ------------------------------------------------------------------------------------------------
  $("figures").append(...facts.figures.map((f) => el("div", "", el("b", "", f.big, ...(f.unit ? [el("small", "", f.unit)] : [])), el("p", "", f.text), el("p", "src", from(f.source)))));
  $("elsewhere").append(...facts.elsewhere.map((f) => el("div", "", el("b", "", f.big), el("p", "", f.text), el("p", "src", from(f.source)))));
  $("src-probleme").append("(", from("plafond"), ", ", from("uemoa"), ")");

  // La garantie ------------------------------------------------------------------------------------------------
  const NET = PREUVES.network;
  $("leaves").append(...[`Une table de sommes brouillées : ${nf(NET.bytes / 1000)} ko, une fois par saison`, "Un oui ou un non : le nouveau modèle fait-il au moins aussi bien chez vous ?", "Pour un compte signalé : une marque illisible, effacée après 90 jours"].map((t) => el("li", "", t)));
  $("bound").textContent = pc(NET.bound, 1);
  $("bound-text").textContent = "La chance maximale qu'a un espion de deviner si un client figure dans votre envoi. Il peut savoir tout le reste : vos autres clients, la méthode, les envois des autres membres. À pile ou face, il aurait 50 %.";
  $("bound-price").textContent = `Cette protection se paie en volume : il faut environ 300 cas confirmés par institution et par saison pour y gagner. ${nf(NET.pilot.attacks)} attaques jouées contre ce réseau, ${nf(NET.pilot.stopped)} arrêtées ; elles ont été jouées par nous, et aucun cabinet extérieur ne l'a encore contrôlé.`;

  // Un attaquant, six marques ----------------------------------------------------------------------------------
  const N = T.names, LANDS = { bf: "Burkina Faso", ci: "Côte d'Ivoire", sn: "Sénégal", ml: "Mali", ne: "Niger", tg: "Togo", bj: "Bénin" };
  $("same").append(...N.same.map((r) => el("div", "", el("b", "", r.name), el("span", "who", `${LANDS[r.country]}, parmi les ${nf(r.rank)} sites les plus visités`), el("code", "", r.start, ".", el("mark", "", "nom masqué")))));
  const bf = N.countries.bf;
  $("same-text").textContent = fr_(`Rien qu'au Burkina, ${bf.traps} adresses de ce genre figurent parmi les ${nf(bf.sites)} sites les plus visités, dont ${bf.top5000} dans les 5 000 premiers. Dans les sept pays, ${N.new} des ${N.traps} n'apparaissaient dans aucune des listes de février, mai et août. Une liste noire arrive après coup ; chercher son propre nom, non.`);
  $("same-note").append("Classement à la main d'après l'adresse seule : piège probable, à confirmer par chaque marque. La fin de ces six adresses est la même ; elle reste masquée tant qu'aucune marque ne l'a confirmée. Chaque marque peut demander sa liste. Visites : ", from("crux"), ". La LONAB a déjà dénoncé un faux « LONAB CASINO » (", from("lonab"), ").");

  // La chaîne --------------------------------------------------------------------------------------------------
  const THREADS = ["--t1", "--t2", "--t3", "--t4", "--t5"];
  const weave = $("weave");
  const heads = el("div", "heads", el("div", "name", "Qui est relié"), el("div", "", ...chain.signals.map((s) => el("span", "", s.name))));
  weave.append(heads, ...chain.members.map((m, i) => {
    const row = el("label", "member"), box = el("input");
    row.style.setProperty("--t", `var(${THREADS[i]})`);
    box.type = "checkbox";
    box.id = `member-${m.id}`;
    box.addEventListener("change", () => { S.members[m.id] = box.checked; link(); });
    row.append(box, el("span", "name", el("b", "", m.name), el("small", "", `voit ${m.sees}`)), el("span", "thread", ...chain.signals.map((s) => { const k = el("i", s.who.includes(m.id) ? "on" : ""); k.title = s.name; return k; })));
    return row;
  }));
  const one = chain.signals[0].detector;
  const STAGES = [["Un opérateur seul", ["emetteur"]], ["Avec ses clients et les signalements", ["emetteur", "telephone", "liste"]], ["Avec l'opérateur qui reçoit", ["emetteur", "telephone", "liste", "receveur"]], ["Avec un télécom", ["emetteur", "telephone", "liste", "receveur", "telecom"]]];
  const usable = (who) => chain.signals.filter((s) => s.who.every((w) => who.includes(w)));
  $("stages").append(...STAGES.map(([name, who], i) => {
    const b = el("button", "row us stage", el("span", "", name), el("span", "", el("i")), el("b"));
    b.type = "button";
    b.id = `stage-${i}`;
    b.addEventListener("click", () => { S.members = Object.fromEntries(who.map((w) => [w, true])); link(); });
    return b;
  }));
  function link() {
    const prior = Math.round(10 ** S.prior / 100) * 100, tolerance = Number(S.tolerance);
    for (const m of chain.members) $(`member-${m.id}`).checked = !!S.members[m.id];
    const linked = chain.members.map((m) => m.id).filter((m) => S.members[m]), on = usable(linked);
    STAGES.forEach(([, who], i) => {
      const b = $(`stage-${i}`), share = Chaine.best(usable(who), prior, tolerance, chain.atypical).caught;
      b.setAttribute("aria-pressed", String(who.length === linked.length && who.every((w) => linked.includes(w))));
      b.children[1].firstChild.style.width = pc(share).replace(/\s/g, "");
      b.children[2].textContent = pc(share);
    });
    const r = Chaine.best(on, prior, tolerance, chain.atypical);
    $("prior-out").textContent = nf(prior);
    $("caught").textContent = pc(r.caught);
    $("caught-text").textContent = fr_(r.caught
      ? `des arnaques arrêtées avant le départ de l'argent, avec au plus ${nf(tolerance)} ${tolerance > 1 ? "fausses alertes" : "fausse alerte"} pour chacune : ${nf(r.alarmsPerMillion, 1)} envois à rappeler par million.`
      : linked.length ? "Rien à faire avec ces signaux seuls : à ce niveau de rareté, ils dérangeraient trop de clients honnêtes." : "Personne n'est relié : c'est la situation d'aujourd'hui, la plainte arrive après le retrait.");
    const alone = Chaine.alone(one.caught, one.false_alarm, prior), two = Chaine.alone(one.caught ** 2, one.false_alarm ** 2, prior);
    $("rare").textContent = fr_(`Prenons une arnaque pour ${nf(prior)} envois. Un excellent détecteur, qui en attrape ${pc(one.caught)} et se trompe sur ${pc(one.false_alarm)} des envois honnêtes, lève alors ${nf(alone)} fausses alertes pour chaque arnaque arrêtée. Aucun service client ne peut suivre. Un deuxième signal indépendant de même qualité ramène ce nombre à ${nf(two, two < 10 ? 1 : 0)}. Le plus gros opérateur a donc autant besoin des autres que le plus petit.`);
  }
  $("prior").addEventListener("input", (e) => { S.prior = Number(e.target.value); link(); });
  $("tolerance").addEventListener("change", (e) => { S.tolerance = e.target.value; link(); });
  {
    const label = (t, v) => { const c = el("td", "num", v); c.dataset.l = t; return c; };
    const rows = chain.signals.map((s) => el("tr", "", el("td", "", el("b", "", s.name)), label("Présent dans une arnaque", pc(s.scam)), label("Présent dans un envoi honnête", pc(s.ordinary, s.ordinary < 0.001 ? 2 : s.ordinary < 0.01 ? 1 : 0)), el("td", "", `${cap(s.origin)}. ${s.why}`)));
    $("origins").append(el("p", "", `Le calcul est exact, mais ses entrées sont des hypothèses, sauf la reconnaissance des messages. Le pilote sert à les remplacer par des mesures. Une part de ${pc(chain.atypical, 1)} des clients honnêtes est supposée vivre une journée inhabituelle qui déclenche tout dix fois plus souvent : sans elle, le résultat serait trop beau.`),
      el("table", "", el("thead", "", el("tr", "", el("th", "", "Signal"), el("th", "num", "Arnaque"), el("th", "num", "Envoi honnête"), el("th", "", "Origine"))), el("tbody", "", ...rows)),
      el("p", "note", "Signaux des télécoms : ", from("gsma"), ". Quatre arnaques décrites : ", from("orange"), "."));
  }
  {
    /* two notices, same words: only the operator's ledger tells them apart */
    const ledger = [25000, 7500], notice = (sum, who, left) => `Laafi Cash : vous avez reçu ${sum} FCFA de ${who}. Nouveau solde : ${left} FCFA.`;
    const chip = (r) => el("span", `chip ${r.verdict}`, DATA.claims.titles.message[r.verdict][0]);
    $("linked").append(el("table", "", el("thead", "", el("tr", "", el("th", "", "Message reçu"), el("th", "", "Sans opérateur"), el("th", "", "Relié à l'opérateur"))),
      el("tbody", "", ...[notice("25 000", "OUEDRAOGO Awa", "31 500"), notice("75 000", "KABORE Issouf", "106 500")].map((m) => {
        const c = opinion(m).chance, cells = [el("td", "", m), el("td", "", chip(Verifier.verify(m, c))), el("td", "", chip(Verifier.verify(m, c, { account: ledger })))];
        cells[1].dataset.l = "Sans opérateur"; cells[2].dataset.l = "Relié à l'opérateur";
        return el("tr", "", ...cells);
      }))), el("p", "note", "Opérateur, personnes et sommes inventés. L'opérateur répond oui ou non : il ne donne ni le solde, ni l'historique."));
  }

  // Preuves ----------------------------------------------------------------------------------------------------
  const bar = (name, value, us = false, text = pc(value), max = 1) => {
    const fill = el("i"), row = el("div", `row${us ? " us" : ""}`, el("span", "", name), el("span", "", fill), el("b", "", text));
    fill.style.width = `${(100 * value) / max}%`;
    return row;
  };
  const rows = (...kids) => el("div", "rows", ...kids);
  const card = (title, body, note, sources, full = false) => el("article", full ? "full" : "", el("h3", "", title), ...body, el("p", "src", note, " ", ...sources.flatMap((s, i) => [i ? ", " : "(", from(s)]), ")"));
  const sl = M.slow["1000"], ab = M.abidjan, dis = Object.fromEntries(M.disguises.map((d) => [d.test, d]));
  const f1 = Object.fromEntries(M.benchmark.map((b) => [b.model, b]));
  const se = T.senders, L = T.links, LN = T.links_network, A = T.apps, O = T.ordinary;
  const drawReplay = el("div", "replay", document.createElementNS("http://www.w3.org/2000/svg", "svg"));
  $("bound-rows").append(rows(el("h3", "", "Chances de deviner si un message y figure"), bar("Sans garantie", NET.spy.inf.seen), bar("Meilleur espion essayé", NET.spy["0.5"].seen, true), bar("Limite démontrée", NET.bound, false, pc(NET.bound, 1)),
    el("h3", "", `Arnaques d'un type jamais vu, avec ${nf(NET.seen.English.guaranteed[0][0])} cas par membre`), bar("Seul", NET.seen.English.alone[0]), bar("En réseau, avec garantie", NET.seen.English.guaranteed[0][1], true), bar("En réseau, sans garantie", NET.seen.English.open[0])),
    el("p", "src", `${nf(NET.spy["0.5"].tries)} essais de l'espion sur de vrais signalements ; 50 % : pile ou face. Avec ${nf(NET.seen.English.guaranteed[1][0])} cas par membre, le réseau remonte à ${pc(NET.seen.English.guaranteed[1][1])}. (`, from("imc25"), ")"));
  $("proofs").append(
    card("La question la plus utile ne coûte rien : qui l'a envoyé ?", [
      el("p", "", "Un vrai avis de compte porte un nom. Une arnaque qui se fait passer pour un organisme arrive presque toujours d'un numéro ordinaire."),
      rows(el("h4", "", "Envoyés depuis un numéro ordinaire"), bar("Arnaques au nom d'un organisme", se.scams_from_number / se.scams, true), bar("Vrais avis de compte", se.real_from_number / se.real))],
      `${nf(se.scams)} signalements du monde entier ; ${nf(se.real)} vrais avis lus sur 20 téléphones nigérians. À refaire au Burkina. Un nom affiché, lui, ne prouve rien.`, ["imc25", "exais"]),
    card("Une liste noire ne voit pas les nouveaux pièges", [
      el("p", "", `Liens d'hameçonnage confirmés au Japon en 2026, comparés à une liste de ${nf(L.list_size)} sites déjà dénoncés.`),
      rows(bar("Déjà dans la liste", L.list_known, false, pc(L.list_known, 1)), bar("Vus par le petit modèle", L.model_new, true)),
      el("p", "", `Et ${nf(LN.members)} institutions qui n'ont vu que les pièges à leur propre nom reconnaissent ceux des autres :`), rows(bar("Seule", LN.alone[0]), bar("En réseau", LN.network[0], true))],
      `${nf(L.n_new)} propriétaires jamais vus, 1 % de fausses alertes. En Afrique de l'Ouest, le modèle signale ${pc(L.west_flagged, 1)} des ${nf(L.n_west)} sites les plus visités : il reste un indice, jamais une preuve.`, ["jpcert", "phishdb", "crux"]),
    card(`Chevaux de Troie bancaires BankBot : ${pc(A.bankbot_danger)} reconnus avant l'installation`, [
      el("p", "", "La fiche d'une application dit ce qu'elle pourra faire. Lire les codes et agir à votre place, les deux ensemble, c'est l'outil du voleur."),
      rows(el("h4", "", "Réponse « Dangereuse »"), bar(`Famille BankBot (${A.n_bankbot})`, A.bankbot_danger, true), bar("Toutes les malveillantes", A.danger[0], true), bar("Honnêtes, à tort", A.danger[1]), el("h4", "", "Réponse « Méfiance » ou pire"), bar("Toutes les malveillantes", A.any[0], true), bar("Honnêtes, à tort", A.any[1]))],
      `Règle écrite à la main, aidée d'un petit modèle appris avant 2018 ; test sur ${nf(A.n_bad)} malveillantes et ${nf(A.n_good)} honnêtes de 2018 à 2020. Aucune donnée publique comparable n'est plus récente.`, ["kronodroid"]),
    card("Combien de fois Kolosi se trompe", [
      el("p", "", "Un contrôle qui crie au loup est vite ignoré. Part de ce qui est honnête et reçoit quand même « Méfiance » ou pire."),
      rows(bar("Conversations en français", O.chat[1], false, pc(O.chat[1], 1), 0.1), bar("Sites les plus visités de la région", O.sites[1], false, pc(O.sites[1], 1), 0.1), bar("Messages reçus, publicités comprises", O.phones[1], false, pc(O.phones[1], 1), 0.1), bar("Applications honnêtes", A.any[1], false, pc(A.any[1], 1), 0.1))],
      `Échelle de 0 à 10 %. ${nf(O.chat[0])} conversations, règles seules ; ${nf(L.n_west)} sites de sept pays, vrais pièges compris, annuaire complété en les lisant ; ${nf(O.phones[0])} messages de dix téléphones nigérians jamais vus (${pc(O.phones_fresh[1], 1)} sans les ${nf(O.phones[0] - O.phones_fresh[0])} envois de masse qui avaient aussi atteint un téléphone d'apprentissage). ${O.phones[2] ? `${pc(O.phones[2], 2)} de ces messages sont` : "Aucun de ces messages n'est"} déclaré « Arnaque ».`, ["exais", "crux", "kronodroid"]),
    card("En français, relier demande environ 300 arnaques par institution", [
      el("p", "", "Même essai que plus haut, sur les signalements en français. Avec trop peu de cas, le brouillage couvre ce qu'il y a à apprendre."),
      rows(el("h4", "", "Arnaques d'un type jamais rencontré"), bar("Seul", NET.seen.French.alone[0]), ...NET.seen.French.guaranteed.slice(0, 2).map(([n, v], i) => bar(`Reliés, ${nf(i ? 10 * Math.round(n / 10) : n)} cas chacun`, v, i === 1)), bar("Reliés, sans garantie", NET.seen.French.open[0]))],
      `${nf(M.reports_French)} vrais signalements, dix tirages. Le premier point est mesuré ; le second simule trois fois plus de cas. En dessous de ce volume, nous disons d'attendre.`, ["imc25", "exais"]),
    card("Le test qui a changé le produit : 34 vrais messages d'Abidjan", [
      el("p", "", `Sur le texte seul, le modèle ne vaut guère mieux que le hasard (aire sous la courbe ${nf(ab.auc, 2)}). ${ab.copies} des ${ab.scams} arnaques copient un vrai reçu mot pour mot : aucun modèle ne peut les voir, le registre de l'opérateur si.`),
      rows(el("h4", "", `Arnaques signalées, sur ${ab.scams}`), bar("Modèle seul", ab.model_caught / ab.scams, false, String(ab.model_caught)), bar("Avec vérifications", ab.caught / ab.scams, true, String(ab.caught)), el("h4", "", `Messages ordinaires signalés à tort, sur ${ab.plain}`), bar("Modèle seul", ab.model_false / ab.plain, false, String(ab.model_false)), bar("Avec vérifications", ab.false / ab.plain, true, String(ab.false)))],
      "Les réponses de l'opérateur sont simulées et les règles ont été écrites après lecture de ces messages : c'est une illustration, pas une preuve.", ["abidjan"]),
    card("64 ko suffisent, sans connexion", [
      el("p", "", "Score F1 sur le banc public swahili, avec des scénarios d'arnaque absents de l'apprentissage."),
      rows(...[["Ensemble de modèles, publié", "Ensemble de modèles"], ["Notre modèle, 64 ko", "Notre modèle, un octet par poids"], ["Bayes naïf, publié", "Bayes naïf"], ["AfroXLMR, publié", "Transformeur AfroXLMR"], ["Vecteurs de LLaMA, 16 Mo", "Vecteurs tirés de LLaMA (WordLlama)"], ["Règle du téléphone, publiée", "Règle du téléphone"]].map(([name, key]) => bar(name, f1[key].swahili, name.startsWith("Notre"), nf(f1[key].swahili, 3))))],
      "Petit banc : 152 messages de test. Une ou deux erreurs séparent les trois premiers, ils se valent. Un modèle de langue garde sa place ailleurs, pour expliquer et traduire.", ["wdyri"]),
    card("Déguiser une arnaque la trahit, sauf en mélangeant les langues", [
      el("p", "", "Mêmes arnaques, réécrites pour tromper les filtres. Une lettre étrangère ou un mot coupé devient une preuve."),
      rows(...["Lettres sosies", "Alphabets jamais vus", "Mots coupés ou collés", "Mots anglais mélangés"].map((k) => bar(k, dis[k].with_check, true)), bar("Sans déguisement", dis["Aucun"].with_check))],
      `Déguisement vu à tort dans ${pc(dis["Messages ordinaires signalés à tort"].with_check, 2)} de ${nf(dis["Messages ordinaires signalés à tort"].n)} messages ordinaires.`, ["wdyri", "exais"]),
    card(`${nf(200)} vrais messages suffisent pour ouvrir une langue`, [
      el("p", "", "Part des arnaques attrapées selon le nombre d'exemples locaux, moyenne de la Tanzanie, du Malawi et du Mozambique."),
      rows(...[10, 50, 100, 200, 400].map((n) => bar(`${n} messages`, M.newcomer["seul"][n].caught[0], n === 200)))],
      `Partir du modèle d'autres langues n'aide pas (${pc(M.newcomer["réseau"][200].caught[0])} à 200 messages) : le réseau se construit langue par langue, et l'UEMOA partage le français.`, ["wdyri", "moz"]),
  );

  // Cyberattaques ----------------------------------------------------------------------------------------------
  $("wave").append(...facts.wave.map((w) => el("li", "", el("b", "", w.date), el("p", "", `${w.text} (`, from(w.source), ")"))));
  $("rule47").append("À partir du 1er janvier 2027, la circulaire 011-2026 de la Commission bancaire permet aux établissements de l'UMOA de participer au partage d'information sur les menaces (article 47, ", from("article47"), "). Reste à le faire sans dire qui a été touché, ni comment : c'est ce que ce réseau doit permettre.");
  $("slow-title").textContent = `Une attaque lente se trahit par la somme de ses gestes : ${pc(sl["preuves additionnées"][0])} détectées, contre ${pc(sl["une alerte à la fois"][0])}`;
  $("slow").append(drawReplay, el("p", "src", `Détection à 1 % de machines saines alertées. Si l'attaque se cache dans 5 000 connexions, on tombe à ${pc(M.slow["5000"]["preuves additionnées"][0])}. Scénario composé à partir de vraies connexions, pas une vraie campagne d'espionnage. (`, from("unsw"), ")"));
  const at = TISSU.cloth.attaques.unseen;
  $("cyber-todo").append(el("li", "", el("b", "", "Lire les journaux d'un vrai réseau."), " Notre essai lit un jeu public, déjà mis en forme."),
    el("li", "", el("b", "", "Refaire la mesure sur les attaques d'aujourd'hui."), " Celles-ci viennent d'un laboratoire et datent de 2015. (", from("unsw"), ")"),
    el("li", "", el("b", "", "Regagner la marge de la garantie."), ` Avec elle, ${pc(at.garanti[0])} des attaques jamais subies sont reconnues ; sans elle, ${pc(at.ouvert[0])}.`),
    el("li", "", el("b", "", "Travailler avec ceux qui partagent déjà des alertes."), " À Dakar, l'ACRC réunit 76 institutions. Leurs alertes sont écrites et lues par des personnes ; Kolosi y ajouterait un modèle qui apprend. (", from("acrc"), ")"));

  function drawTimeline() {
    const svg = drawReplay.firstChild, W = Math.max(280, svg.clientWidth || 600), H = 240, left = 8, right = 8, base = H - 30;
    const top5 = (values) => { const best = []; return values.map((v) => { best.push(v); best.sort((a, b) => b - a); best.length = Math.min(best.length, 5); return best.reduce((s, x) => s + Math.max(0, x), 0); }); };
    const a = top5(replay.attacked), h = top5(replay.healthy), n = a.length, high = 1.12 * Math.max(...a, replay.limit);
    const x = (i) => left + ((W - left - right) * i) / (n - 1), y = (v) => base - ((base - 34) * v) / high;
    const path = (v) => v.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p).toFixed(1)}`).join("");
    const cross = a.findIndex((v) => v >= replay.limit), ns = (t, at_, text) => { const e = document.createElementNS("http://www.w3.org/2000/svg", t); for (const k in at_) e.setAttribute(k, at_[k]); if (text) e.textContent = text; return e; };
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", `Somme des indices au fil de ${n} connexions : la machine attaquée passe la limite à la connexion ${cross + 1}, la machine saine reste dessous.`);
    svg.replaceChildren(
      ns("line", { x1: left, x2: W - right, y1: base, y2: base, stroke: "var(--rule)" }),
      ns("line", { x1: left, x2: W - right, y1: y(replay.limit), y2: y(replay.limit), stroke: "var(--bad)", "stroke-width": 2, "stroke-dasharray": "6 5" }),
      ns("path", { d: path(h), fill: "none", stroke: "var(--mute)", "stroke-width": 3 }), ns("path", { d: path(a), fill: "none", stroke: "var(--main)", "stroke-width": 4 }),
      ...replay.place.map((p) => ns("rect", { x: x(p) - 5, y: base - 5, width: 10, height: 10, rx: 2, fill: "var(--bad)" })),
      ns("text", { x: left, y: y(replay.limit) - 8 }, "Limite d'alerte"), ns("text", { x: left, y: H - 6 }, "Sept gestes de l'attaquant, en rouge"),
      ns("text", { x: W - right, y: Math.max(16, y(a[n - 1]) - 10), "text-anchor": "end" }, "Machine attaquée"), ns("text", { x: W - right, y: y(h[n - 1]) + 20, "text-anchor": "end" }, "Machine saine"));
    if (cross >= 0) svg.append(ns("circle", { cx: x(cross), cy: y(a[cross]), r: 7, fill: "var(--bad)" }));
  }

  // Rentabilité ------------------------------------------------------------------------------------------------
  const all = Chaine.best(chain.signals, chain.prior, chain.false_per_scam, chain.atypical).caught;
  function money() {
    const { ops, loss, price, stopped } = S, saved = (loss * stopped) / 100, paid = ops * price;
    $("stopped-out").textContent = `${nf(stopped)} %`;
    const ratio = paid > 0 ? saved / paid : 0;
    $("ratio").textContent = paid > 0 ? `${nf(ratio, ratio < 10 ? 1 : 0)} F` : "–";
    $("ratio-text").textContent = fr_(paid > 0 ? `de pertes évitées pour 1 F payé${ratio < 1 ? " : à ce prix, le service coûte plus qu'il ne rapporte." : "."}` : "Indiquez un nombre d'opérations et un prix.");
    const line = (t, v) => [el("dt", "", t), el("dd", "", v)];
    $("yield").replaceChildren(...line("Pertes évitées par mois", `${nf(saved, saved < 10 ? 1 : 0)} M F`), ...line("Prix payé par mois", `${nf(paid, paid < 10 ? 1 : 0)} M F`), ...line("Recettes du service par an", `${nf(12 * paid, 12 * paid < 10 ? 1 : 0)} M F`));
    $("calc-note").textContent = fr_(`${facts.market[S.preset]?.note ?? "Valeurs saisies à la main."} Part arrêtée par défaut : le résultat de la chaîne avec les cinq acteurs reliés. Prix par défaut : environ un quart de la perte évitée. Le client perd l'argent, pas l'opérateur : ce qui fait payer l'opérateur, ce sont les réclamations, les départs de clients et la demande du régulateur, qui ne sont pas comptés ici.`);
  }
  function fill() { for (const k of ["ops", "loss", "price"]) $(k).value = S[k]; $("stopped").value = S.stopped; $("preset").value = S.preset; }
  function preset(name) { Object.assign(S, { preset: name, ops: facts.market[name].ops, loss: facts.market[name].loss, price: facts.price, stopped: Math.round(100 * all) }); fill(); money(); }
  $("preset").addEventListener("change", (e) => preset(e.target.value));
  for (const k of ["ops", "loss", "price", "stopped"]) $(k).addEventListener("input", (e) => { const v = Number(e.target.value); S[k] = Number.isFinite(v) && v >= 0 ? v : 0; money(); });

  // Pilote, santé, limites -------------------------------------------------------------------------------------
  const worst = Chaine.best(chain.signals, chain.prior, chain.false_per_scam, 0.02).caught;
  $("steps").append(...[["Semaine 1", "Installation sur place. Accord écrit sur ce que le service lit. L'annuaire de la marque est validé et mis en ligne."], ["Semaines 2 et 3", "Lecture des arnaques passées. Mesure du poids de chaque signal."], ["Semaines 4 à 7", "Observation en direct : le service note, il ne bloque personne."], ["Semaine 8", "Rapport chiffré, contrôlé par le responsable fraude. Décision."]].map(([t, x]) => el("li", "", el("b", "", t), el("p", "", x))));
  $("stop-rule").textContent = `Règle d'arrêt, fixée d'avance : si moins de ${pc(worst)} des arnaques passées auraient été arrêtées à 3 fausses alertes pour une vraie, on s'arrête là.`;
  const he = Object.fromEntries(M.health.map((h) => [h.way, h])), alone = he["seul"], net = he["réseau"];
  const W = TISSU.waves;
  $("health-text").textContent = `L'alerte dit si les cas vont au moins doubler dans les deux semaines. Sur ${nf(W.surges)} poussées en un an, un pays seul en annonce ${nf(W.seen.seul)}, une simple règle de croissance ${nf(W.seen["règle"])}, le réseau ${nf(W.seen["réseau"])}.`;
  $("health-limit").textContent = `Le gain est net (aire sous la courbe ${nf(alone.auc, 2)} seul, ${nf(net.auc, 2)} en réseau, gain de ${nf(net.gain_low, 2)} à ${nf(net.gain_high, 2)}). À 10 % de fausses alertes, il vient entièrement du signal des voisins. Mais plus de la moitié des poussées passent encore, et les pays où l'on compte peu sont mal servis.`;
  $("health-others").append("(", from("fael"), ")");
  $("health").append(rows(el("h3", "", `Doublements de cas annoncés, sur ${nf(net.waves)} semaines concernées, à 10 % de fausses alertes`), bar("Pays seul", alone.caught, false), bar("Règle de croissance", he["règle de croissance"].caught), bar("Modèle commun, sans les voisins", he["réseau, sans les voisins"].caught), bar("En réseau", net.caught, true)), el("p", "src", "Appris jusqu'en juin 2021, testé de juillet 2021 à juin 2022 (", from("jhu"), ")."));
  $("limits").append(...[
    "L'annuaire des adresses officielles a été dressé à partir de pages publiques. Chaque marque doit valider le sien avant une diffusion large.",
    "Aucun registre public ne dit à qui est un numéro. Sans opérateur partenaire, Kolosi ne connaît que le pays, quelques numéros officiels et vos propres signalements.",
    "Les fichiers .apk ne concernent qu'Android. Une application déjà installée se vérifie avec Play Protect, pas ici.",
    "Aucune donnée réelle d'opérations d'argent mobile n'est publique. Hors messages, les poids des signaux sont des hypothèses.",
    `Kolosi en laisse passer : ${T.whole.Francophone.scams[2]} arnaques sur ${T.whole.Francophone.scams[0]}, dans les messages français mis de côté. Presque tous viennent de France, il faut collecter ici.`,
    "Une arnaque sans lien, sans numéro et sans ordre précis ressemble à un message ordinaire. Le texte seul ne peut pas trancher.",
    "Les arnaques par appel vocal ne sont vues que par le signal du télécom.",
    `La garantie protège chaque client pour une saison par an. Un client de deux institutions compte dans deux tables : la limite passe alors de ${pc(NET.bound, 1)} à ${pc(NET.bound_two, 1)}.`,
    "La clé qui masque les numéros est coupée en deux, chez deux responsables différents. S'ils s'entendaient, ils pourraient essayer tous les numéros.",
    "Le réseau entre institutions a tourné sur une seule machine et n'a été attaqué que par nous. Aucun cabinet extérieur ne l'a encore contrôlé.",
    "Le partage de signaux entre opérateurs n'a pas encore de base légale claire dans l'UEMOA. Il faut l'accord des autorités de protection des données.",
    "Les attaques informatiques viennent d'un laboratoire et datent de 2015. La garantie y a été mesurée, mais ce terrain n'est pas encore branché au réseau.",
    "Pour les épidémies, le réseau ne partage que des chiffres de pays, sans personne derrière : la garantie n'y est pas nécessaire, l'accord des ministères si.",
  ].map((t) => el("li", "", t)));
  [...$("limits").children].find((li) => li.textContent.startsWith("Le partage de signaux")).append(" (", from("osiris"), ")");
  $("sources").append(...facts.sources.map((s) => { const a = el("a", "", s.title); a.href = s.url; return el("li", "", a); }));

  for (const view of ["projet", "arnaques", "cyberattaques", "epidemies"]) for (const walk = document.createTreeWalker($(`v-${view}`), NodeFilter.SHOW_TEXT); walk.nextNode();) if (walk.currentNode.parentNode.tagName !== "SVG") walk.currentNode.data = fr_(walk.currentNode.data);
  if (S.ops === null) preset("burkina"); else { fill(); money(); }
  $("prior").value = S.prior;
  $("tolerance").value = S.tolerance;
  link();
  drawTimeline();
  new ResizeObserver(drawTimeline).observe(drawReplay);
}
