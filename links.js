/* Who is behind a link? Twin of src/fedbridge/links.py; the directory is links.json. */
"use strict";
const Liens = (() => {
  const { book, model, known: seen } = (typeof DATA !== "undefined" ? DATA : globalThis.DATA).links;
  const BUCKETS = model.buckets, bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const weights = new Int8Array(bytes(model.weights).buffer), bloom = bytes(seen.bits);
  const SUFFIXES = new Map(book.suffixes.split(";").map((e) => { const [t, v] = e.split(":"); return [t, new Set(v.split(","))]; }));
  const list = (s) => (s ? s.split(" ") : []);
  const ENDINGS = new Set(list(book.endings)), OPEN = new Set(list(book.open)), HIDDEN = new Set(list(book.hidden)), TAILS = new Set(list(book.tails)), NAMESAKES = new Set(list(book.namesakes)), PLATFORMS = new Set(list(book.platforms)), STORES = new Set(list(book.stores));
  const OFFICIAL = new Map(), WORDS = new Map(), LABELS = new Map();
  for (const [b, e] of Object.entries(book.brands)) {
    for (const d of list(e.domains)) OFFICIAL.set(d, b);
    for (const w of list(e.words)) WORDS.set(w, b);
    for (const w of list(e.labels)) LABELS.set(w, b);
  }
  const PUBLIC = list(book.public).map((s) => "." + s);

  const WRAP = "()[]{}<>\"'«»“”‘’,;:!?*_ \u00a0";
  const BARE = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}(?::\d{1,5})?(?:[/?#].*)?$/i;
  const SCHEME = /^h(?:tt|xx)ps?:\/{0,3}/i, IP = /^\d{1,3}(?:\.\d{1,3}){3}$/;
  const AMBIGUOUS = new Set(list("je de la et ne me si as es se sa ma il lu au est pour so do no in is it my at am be by to us mo li ai ca ce"));
  const trim = (t) => { let a = 0, b = t.length; while (a < b && WRAP.includes(t[a])) a++; while (b > a && WRAP.includes(t[b - 1])) b--; return t.slice(a, b).replace(/\.+$/, ""); };
  const upper = (c) => c !== c.toLowerCase() && c === c.toUpperCase();

  function find(message) {
    const text = Array.from(message).slice(0, Texte.READ).join("").replace(/(h(?:tt|xx)ps?)\s?:\s?\/\/\s?/gi, "$1://").replace(/[\[({]\s?(?:\.|dot|point)\s?[\])}]/gi, "."), out = [];
    for (let token of text.split(/\s+/)) {
      token = trim(token);
      if (SCHEME.test(token)) {
        token = token.replace(SCHEME, (m) => (/^(?:https|hxxps)/i.test(m) ? "https://" : "http://"));
        if (token.length > 10) out.push(token);
      } else if (!token.includes("@") && BARE.test(token)) {
        const head = token.split(/[/?#:]/)[0], last = head.slice(head.lastIndexOf(".") + 1);
        const sentence = upper(last[0]) && !upper(head[0]) && token.length === head.length;
        if (ENDINGS.has(last.toLowerCase()) && !sentence && (!AMBIGUOUS.has(last.toLowerCase()) || token !== head || head.toLowerCase().startsWith("www.") || token === message.trim())) out.push(token);
      }
    }
    return [...new Set(out)].slice(0, 30);
  }

  const plain = (host) => host.normalize("NFKC").normalize("NFD").replace(/\p{M}/gu, "").replace(/[^\u0000-\u007f]/g, (c) => Texte.LOOKALIKES.get(c) ?? c);

  function split(url) {
    const rest = url.trim().replace(SCHEME, ""), cut = rest.search(/[/?#\\]/);
    const authority = cut < 0 ? rest : rest.slice(0, cut), path = cut < 0 ? "" : rest.slice(cut), at = authority.lastIndexOf("@");
    const bait = at < 0 ? "" : authority.slice(0, at), host = authority.slice(at + 1).replace(/:\d*$/, "").replace(/^\.+|\.+$/g, "").toLowerCase(), labels = host.split(".");
    if (IP.test(host)) return { host, owner: host, name: "", suffix: "", sub: "", path, bait, open: "" };
    for (let n = Math.min(4, labels.length); n > 1; n--) {
      const end = labels.slice(-n).join(".");
      if (OPEN.has(end)) return labels.length === n ? { host, owner: host, name: "", suffix: end, sub: "", path, bait, open: end }
        : { host, owner: labels.slice(-n - 1).join("."), name: labels[labels.length - n - 1], suffix: end, sub: labels.slice(0, -n - 1).join("."), path, bait, open: end };
    }
    const deep = SUFFIXES.get(labels[labels.length - 1]) ?? new Set();
    let n = 1;
    if (labels.length > 2 && (deep.has(labels[labels.length - 2]) || deep.has("*"))) {
      n = 2;
      if (labels.length > 3 && deep.has(`${labels[labels.length - 3]}.${labels[labels.length - 2]}`)) n = 3;
    }
    return { host, owner: labels.slice(-n - 1).join("."), name: labels.length > n ? labels[labels.length - n - 1] : "", suffix: labels.slice(-n).join("."), sub: labels.slice(0, -n - 1).join("."), path, bait, open: "" };
  }

  const DIGITS = { 0: "o", 1: "l", 3: "e", 4: "a", 5: "s", 7: "t", 8: "b" };
  function near(a, b) {
    if (a === b || Math.abs(a.length - b.length) > 1) return false;
    let i = 0;
    while (i < Math.min(a.length, b.length) && a[i] === b[i]) i++;
    if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a.slice(i, i + 2) === [...b.slice(i, i + 2)].reverse().join("") && a.slice(i + 2) === b.slice(i + 2));
    if (a.length < b.length) [a, b] = [b, a];
    return a.slice(i + 1) === b.slice(i);
  }

  const beside = (w, tokens) => (tokens.includes(w) && tokens.some((t) => TAILS.has(t))) || tokens.some((t) => (t.startsWith(w) && TAILS.has(t.slice(w.length))) || (t.endsWith(w) && TAILS.has(t.slice(0, t.length - w.length))));
  function brand(part) {
    const all = plain(part.host), end = part.open || part.suffix, how = /^[\u0000-\u007f]*$/.test(part.host) ? "écrit" : "copié";
    const tokens = (end ? all.slice(0, Math.max(0, all.length - end.length - 1)) : "").split(/[^a-z0-9]+/).filter(Boolean), glued = tokens.join("");
    for (const [w, b] of WORDS) if (tokens.includes(w) || (w.length > 4 && glued.includes(w)) || tokens.some((t) => w.length > 3 && t.startsWith(w) && TAILS.has(t.slice(w.length)))) return [b, how];
    const labels = part.sub.split(".");
    for (const [w, b] of LABELS) if (labels.includes(w) || labels.some((label) => label.replace(/[0-9]+$/, "") === w) || [part.name, ...labels].some((label) => beside(w, plain(label).split(/[^a-z0-9]+/)))) return [b, "écrit"];
    for (const t of tokens) {
      const fixed = t.replace(/[0134578]/g, (c) => DIGITS[c]);
      for (const [w, b] of WORDS) {
        if (w.length > 3 && fixed !== t && (fixed === w || (w.length > 4 && fixed.includes(w)))) return [b, "copié"];
        if (w.length > 6 && near(t, w)) return [b, "copié"];
      }
    }
    return ["", ""];
  }

  /* Where a link really leads. A well-known site can carry another address (google.com/url?q=...): that one is judged.
     Read only on sites we know: a stranger could write an official address inside its own to look honest. */
  const INNER = /https?:\/\/[^\s"'<>]+/i, AMP = /^\/amp\/(?:s\/)?([^/?#]+\.[^/?#]+.*)$/;
  function final(url) {
    for (let k = 0; k < 4; k++) {
      const p = split(url);
      if (p.bait || !(OFFICIAL.has(p.owner) || PLATFORMS.has(p.owner) || PLATFORMS.has(p.host) || PUBLIC.some((s) => ("." + p.host).endsWith(s)))) break;
      let path = p.path;
      for (let i = 0; i < 3; i++) path = path.replace(/%([2-7][0-9a-f])/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
      const inner = path.match(INNER), amp = p.name === "google" ? path.match(AMP) : null;
      if (!inner && !amp) break;
      url = inner ? inner[0] : "https://" + amp[1];
    }
    return url;
  }

  function owner(url) {
    const p = split(url), out = { ...p, kind: "inconnu", brand: "", why: "", apk: /\.(?:apk|xapk|apks)(?:$|[?#])/i.test(p.path) };
    if (STORES.has(p.host) && p.path.replace(/^\/+|\/+$/g, "") && !p.bait) return { ...out, kind: "magasin" };
    if ((PLATFORMS.has(p.owner) || PLATFORMS.has(p.host)) && p.path.replace(/^\/+|\/+$/g, "") && !p.bait) return { ...out, kind: "ouvert" };
    if (OFFICIAL.has(p.owner) && !p.bait) return { ...out, kind: "officiel", brand: OFFICIAL.get(p.owner) };
    if (PUBLIC.some((s) => ("." + p.host).endsWith(s)) && !p.bait) return { ...out, kind: "public" };
    const [name, how] = NAMESAKES.has(p.owner) ? ["", ""] : brand(p), all = plain(p.host), before = "." + all.slice(0, all.length - p.owner.length), inside = [...OFFICIAL.keys()].find((d) => before.includes(`.${d}.`));
    if (p.bait.includes(".")) return { ...out, kind: "imposture", brand: name, why: "une fausse adresse est placée devant la vraie" };
    if (inside) return { ...out, kind: "imposture", brand: OFFICIAL.get(inside), why: `${inside} est écrit au début pour tromper` };
    if (how === "copié") return { ...out, kind: "imposture", brand: name, why: "le nom est mal écrit exprès" };
    if (name) return { ...out, kind: "imitation", brand: name };
    if (HIDDEN.has(p.host) || HIDDEN.has(p.owner) || HIDDEN.has(`${p.owner}/${p.path.replace(/^\/+/, "").split("/")[0]}`)) return { ...out, kind: "masqué" };
    if (IP.test(p.host)) return { ...out, kind: "chiffres" };
    return p.open ? { ...out, kind: "ouvert" } : out;
  }

  const HEX = /[0-9a-f]{10,}|(?=[a-z0-9_-]*\d)(?=[a-z0-9_-]*[a-z])[a-z0-9_-]{16,}/g;
  const digits = (s) => (s.match(/[0-9]/g) ?? []).length;
  function pieces(url) {
    const p = split(url), all = plain(p.host), name = plain(p.name), sub = plain(p.sub).replace(/^www\d?(?:\.|$)/, "");
    const path = p.path.toLowerCase().slice(0, 200).replace(HEX, "#").replace(/\d+/g, "0");
    const letters = [...name].filter((c) => c >= "a" && c <= "z"), vowels = letters.filter((c) => "aeiouy".includes(c)).length;
    const run = Math.max(0, ...(name.match(/[bcdfghjklmnpqrstvwxz]+/g) ?? []).map((r) => r.length));
    const out = [`s:${p.suffix || "ip"}`, `t:${all.slice(all.lastIndexOf(".") + 1)}`, `ln:${Math.min(Math.floor(name.length / 3), 9)}`, `ls:${Math.min(sub.length >> 2, 9)}`,
      `dots:${Math.min((sub.match(/\./g) ?? []).length + (sub ? 1 : 0), 4)}`, `hy:${Math.min((name.match(/-/g) ?? []).length, 4)}`, `dg:${Math.min(digits(name), 5)}`, `sd:${Math.min(digits(sub), 5)}`, `op:${p.open ? 1 : 0}`,
      `vw:${letters.length ? Math.floor(5 * vowels / letters.length) : 9}`, `cs:${Math.min(run, 7)}`];
    for (const [tag, text] of [["n", name], ["u", sub]]) {
      const padded = text ? `^${text}$` : "";
      for (const n of [3, 4]) for (let i = 0; i + n <= padded.length; i++) out.push(tag + padded.slice(i, i + n));
      out.push(...text.split(/[^a-z0-9]+/).filter(Boolean).map((t) => `${tag}w:${t}`));
    }
    if (path.replace(/^\/+|\/+$/g, "")) {
      out.push(`pd:${Math.min((path.match(/\//g) ?? []).length, 6)}`, `pl:${Math.min(Math.floor(p.path.length / 12), 9)}`, `q:${path.includes("?") ? 1 : 0}`, `h:${Math.min((path.match(/#/g) ?? []).length, 3)}`);
      out.push(...path.split(/[^a-z0-9]+/).filter(Boolean).map((t) => `pw:${t}`));
    }
    return [...new Set(out.map((x) => Texte.fnv(x) % BUCKETS))].sort((a, b) => a - b);
  }

  /* above 0: closer to known traps than 99 honest addresses out of 100 */
  function score(url) {
    const b = pieces(url);
    return b.reduce((s, k) => s + weights[k], 0) * model.scale / Math.sqrt(b.length) + model.bias - model.limit;
  }
  /* visited in the region for more than six months: says that a site is no throw-away, nothing more */
  function known(url) {
    const o = split(url).owner, a = Texte.fnv(o), b = Texte.fnv("#" + o) | 1, m = bloom.length * 8;
    for (let i = 0; i < seen.hashes; i++) { const k = ((a + Math.imul(i, b)) >>> 0) % m; if (!(bloom[k >> 3] >> (k & 7) & 1)) return false; }
    return true;
  }
  return { WORDS, LABELS, PLATFORMS, find, final, split, owner, pieces, score, known, near };
})();
if (typeof module !== "undefined") module.exports = Liens;
