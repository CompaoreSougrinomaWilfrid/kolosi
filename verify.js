/* Check first, guess second. Twin of src/fedbridge/verify.py; the rules and every sentence are in claims.json. */
"use strict";
const Verifier = (() => {
  let rules, claims, protect, ordinary, notice;
  const AMOUNT = /(\d[\d.,\u00a0\u202f ]*)\s?(?:f\s?cfa|fcfa|cfa|xof|francs?|frs?|f)(?![a-z])/gi;
  const PHONE = /(?:^|[^\w#*./])((?:\+|00)?\d(?:[ .-]?\d){7,13})(?![\w#])/g;
  const LETTER = /\p{L}/u, FILE = /\w\.(?:apk|xapk|apks)\b/i;

  function load(json) {
    rules = json;
    claims = json.claims.map((c) => ({ ...c, rule: new RegExp(c.re), unless: new RegExp(c.not ?? "(?!)") }));
    protect = new RegExp(json.protect, "g");
    ordinary = new RegExp(json.ordinary, "g");
    notice = new RegExp(json.notice);
  }

  const plain = (message) => ` ${Texte.words(Texte.clean(message)).join(" ")} `;
  const noticed = (message) => Texte.parts(message).some((p) => notice.test(plain(p)));
  function reading(message) {
    const texts = Texte.parts(message).map((p) => plain(p).replace(protect, " ").replace(ordinary, " "));
    return claims.filter((c) => texts.some((t) => c.rule.test(t) && !c.unless.test(t))).map(({ id, kind, say }) => ({ id, kind, say }));
  }

  const amounts = (message) => [...message.matchAll(AMOUNT)].map((m) =>
    Number(m[1].replace(/[\s\u00a0\u202f]/g, "").replace(/[.,]+$/, "").replace(/[.,](\d{1,2})$/, "").replace(/[.,]/g, "")));

  const without = (message, found) => found.reduce((s, u) => s.split(u).join(" "), message);
  function numbers(message) {
    const out = new Map();
    for (const m of without(message, Liens.find(message)).replace(AMOUNT, " ").matchAll(PHONE)) {
      const raw = m[1].replace(/\D/g, ""), far = m[1][0] === "+" || raw.startsWith("00"), full = raw.startsWith("00") ? raw.slice(2) : raw;
      const code = far || full.length > 10 ? [3, 2, 1].map((n) => full.slice(0, n)).find((p) => p in rules.countries) ?? "" : "";
      if (!out.has(raw.slice(-8))) out.set(raw.slice(-8), [code, code === "" || code === "226" ? raw.slice(-8).match(/../g).join(" ") : m[1].trim()]);
    }
    return out;
  }
  const phones = (message) => [...numbers(message).keys()];

  function what(message) {
    const found = Liens.find(message);
    if (LETTER.test(without(message, found).replace(/https?:\/\//g, ""))) return "message";
    return found.length ? "lien" : phones(message).length ? "numero" : "message";
  }
  const cited = (message) => [...new Set(Texte.parts(message).flatMap((p) => Texte.words(Texte.clean(p))).map((w) => Liens.WORDS.get(w) || Liens.LABELS.get(w)).filter(Boolean))];

  function verify(message, chance = 0, { limit = 0.5, account = null, reported = null, sender = null, seen = null } = {}) {
    const kind = what(message), found = kind === "message" ? reading(message) : [], ids = new Set(found.map((c) => c.id));
    const urls = Liens.find(message).map(Liens.final), phone = numbers(message), names = kind === "message" ? cited(message) : [], checks = [];
    const any = (...k) => k.some((x) => ids.has(x)), only = (...k) => [...ids].every((x) => k.includes(x));
    const pushes = !only("envoi", "argent", "nouveau", "secret");
    const check = (key, state = "", fields = {}) => {
      let [question, answer, usual, who] = rules.say[key];
      for (const [k, v] of Object.entries(fields)) { question = question.split(`{${k}}`).join(v); answer = answer.split(`{${k}}`).join(v); }
      checks.push({ key, question, answer, state: state || usual, who });
    };

    const hidden = Texte.parts(message).map(Texte.disguise).find(Boolean);
    if (hidden) check("texte", "", { why: hidden });
    if (Array.from(message).length > Texte.READ) check("long");
    if (any("depot", "envoi")) {
      const sums = amounts(message), firm = any("depot", "retour");       /* a relative may only be about to send it */
      if (account && sums.length) check(account.includes(sums[0]) ? "registre_oui" : firm ? "registre_non" : "registre_attente");
      else if (seen !== null) check(seen ? "solde_oui" : firm ? "solde_non" : "solde_attente");
      else check("registre_inconnu");
    }
    if (sender === "numero" || sender === "whatsapp") {
      if (ids.has("depot") && noticed(message)) check(`avis_${sender}`);
      else if (names.length && any("identite", "gain", "menace")) check(`service_${sender}`, "", { brand: names[0] });
    } else if (sender === "nom" && found.length) check("nom");

    let shady = false, page = false;
    if (FILE.test(message) && !urls.some((u) => Liens.owner(u).apk)) check("fichier", names.length ? "faux" : "");
    for (const url of urls) {
      const o = Liens.owner(url), steady = Liens.known(url), brand = o.brand || names[0] || "";
      let key = o.kind, state = "";
      if (key === "imitation" && pushes && !steady) state = "faux";
      else if (key === "ouvert" && pushes) state = "suspect";
      else if (key === "inconnu") {
        const alike = Liens.score(url) >= 0;
        key = names.length && pushes && !steady ? "autre" : steady ? "installe" : alike ? "piege" : "inconnu";
        if (key === "autre" && (alike || (sender === "whatsapp" && ids.has("gain")))) state = "faux";       /* two clues that do not depend on each other */
      }
      check(key, state, { host: o.host, brand, why: o.why });
      page ||= ["ouvert", "inconnu", "installe"].includes(key);
      shady ||= state !== "" || !["officiel", "public", "ouvert", "inconnu", "installe", "magasin"].includes(key);
      if (o.apk && key !== "officiel" && key !== "public") check("apk", brand ? "faux" : "");
      const told = reported?.[o.owner] ?? 0;
      if (told && key !== "officiel" && key !== "public" && !Liens.PLATFORMS.has(o.owner)) check("lien_signale", told >= rules.reports_needed ? "faux" : "", { host: o.owner, times: told });
    }
    for (const [number, [code, said]] of phone) {
      const times = reported?.[number] ?? 0;
      if (number in rules.official_numbers && (code === "" || code === "226")) { check("num_officiel", kind === "numero" ? "bon" : "", { number: said, who: rules.official_numbers[number] }); continue; }
      /* one complaint can be a mistake or a revenge: several are needed to accuse a number */
      if (times) check("num_signale", times >= rules.reports_needed ? "faux" : "", { number: said, times });
      else if (reported) check("num_vierge", "", { number: said });
      if (rules.countries[code]) check("num_ailleurs", any("identite", "gain", "frais", "nouveau") ? "suspect" : "", { number: said, where: rules.countries[code] });
    }
    if (ids.has("chantage")) check("chantage");
    if (ids.has("code")) check("code");
    if (ids.has("ussd")) check("ussd");

    const states = new Set(checks.map((c) => c.state)), keys = new Set(checks.map((c) => c.key));
    const risky = any("retour", "payer", "frais", "avance", "abonnement", "placement", "fortune", "magie") || (any("gain", "menace", "nouveau", "secret", "pret") && (urls.length > 0 || phone.size > 0 || ids.has("partage")))
      || (ids.has("argent") && any("nouveau", "secret")) || (ids.has("identite") && ids.has("menace"));
    const likely = kind === "message" && chance >= limit;           /* nothing else accuses the message: said as such */
    /* An official link vouches for itself only: anybody can add one to a trap. It settles the message when nothing else can be done with it. */
    const own = keys.has("registre_oui") || keys.has("solde_oui");
    const elsewhere = !only("depot", "envoi", "gain", "menace", "identite", "partage") || [...phone].some(([n, [code]]) => !(n in rules.official_numbers && (code === "" || code === "226")));
    const vouched = own || (states.has("bon") && !elsewhere);
    if (!vouched) for (const c of checks) if (c.key === "officiel" || c.key === "public") { c.state = "neutre"; c.answer += rules.added; }       /* no green tick on the honest link of a trap */
    const verdict = states.has("faux") ? "arnaque"
      : states.has("suspect") || (risky && !(vouched && only("depot", "envoi", "gain", "menace", "identite"))) ? "mefiance"
      : vouched && !states.has("ouvert") ? "verifie"                            /* a check wins over the model */
      : keys.has("masqué") || likely ? "mefiance"
      : states.has("ouvert") || states.has("bon") || kind === "numero" || ids.has("nouveau") ? "a_verifier" : "rien";
    const due = new Set(ids);
    if (seen !== null && any("depot", "envoi")) { due.delete("depot"); due.delete("envoi"); if (!seen) due.add("vide"); }
    if (any("frais") && !any("nouveau")) due.delete("payer");
    for (const [k, on] of [["app", keys.has("apk") || keys.has("fichier")], ["lien", shady], ["page", page && !shady], ["numero", kind === "numero" || ids.has("argent")], ["payer", ids.has("nouveau")]]) if (on) due.add(k);
    if (due.has("payer") && kind === "message") due.delete("numero");        /* the same advice, for a relative with a new number */
    if (ids.has("chantage")) { due.clear(); due.add("chantage"); }           /* calling the sender would be the worst advice */
    let advice = [];
    if (verdict !== "verifie") {
      advice = Object.entries(rules.advice).filter(([k]) => due.has(k)).map(([, t]) => t);
      if (!advice.length && verdict !== "rien") advice = [rules.advice.autre];
    }
    /* a question is asked only when its answer can settle something */
    const settled = checks.some((c) => c.state === "faux" && !/^(?:avis|service|solde)_/.test(c.key) && c.key !== "autre");
    const telling = (ids.has("depot") && noticed(message)) || (names.length > 0 && any("identite", "gain", "menace"));
    const asks = settled ? [] : [...(telling ? ["sender"] : []), ...(any("depot", "envoi") && !account ? ["seen"] : [])];
    const basis = kind !== "message" ? (verdict === "a_verifier" && keys.has("magasin") ? "magasin" : "") : verdict === "verifie" ? (own ? "" : "lien") : verdict === "a_verifier" && states.has("bon") ? "reste"
      : likely && verdict === "mefiance" && !risky && !states.has("suspect") && !keys.has("masqué") ? "modele" : "";
    return { what: kind, verdict, basis, claims: found, checks, advice: advice.slice(0, 3), chance: kind === "message" ? chance : 0, asks };
  }
  return { load, reading, amounts, phones, what, cited, verify };
})();
if (typeof module !== "undefined") module.exports = Verifier;
