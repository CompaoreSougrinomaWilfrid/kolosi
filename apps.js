/* What can this application do once installed? Twin of src/fedbridge/apps.py.
   The file is read on the spot: it is never run, and never leaves the phone. */
"use strict";
const Applis = (() => {
  const GUIDE = (typeof DATA !== "undefined" ? DATA : globalThis.DATA).apps;
  const NAME = 0x01010003, PERMISSION = 0x01010006, LARGEST = 1 << 25;       /* a manifest is never this big once opened */
  const BROKEN = "le fichier est abîmé, ou fabriqué pour ne pas être lu", FOREIGN = "ce n'est pas un fichier d'application";
  class Unreadable extends Error {}
  const latin = (b) => Array.from(b, (c) => String.fromCharCode(c)).join("");
  const utf8 = new TextDecoder("utf-8"), utf16 = new TextDecoder("utf-16le");

  /* Deflate, written out so that old phones can read too. */
  const LEN = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DST = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  /* `strict`: refuse what zlib refuses, so that a forged file is said to be unreadable and never harmless */
  function tree(lengths, strict = 0) {
    const count = new Uint16Array(16), first = new Uint16Array(16), symbols = new Uint16Array(lengths.length);
    for (const n of lengths) count[n]++;
    count[0] = 0;
    let left = 1, most = 0;
    for (let i = 1; i < 16; i++) { left = 2 * left - count[i]; if (left < 0) throw new Unreadable(BROKEN); if (count[i]) most = i; }
    if (strict && left > 0 && most && (strict === 2 || most !== 1)) throw new Unreadable(BROKEN);
    for (let i = 1; i < 16; i++) first[i] = first[i - 1] + count[i - 1];
    lengths.forEach((n, s) => { if (n) symbols[first[n]++] = s; });
    return { count, symbols };
  }
  function inflate(src) {
    let at = 0, hold = 0, have = 0, out = new Uint8Array(Math.max(1024, src.length * 4)), size = 0;
    const bits = (n) => {
      while (have < n) { if (at >= src.length) throw new Unreadable(BROKEN); hold |= src[at++] << have; have += 8; }
      const v = hold & ((1 << n) - 1); hold >>>= n; have -= n; return v;
    };
    const symbol = ({ count, symbols }) => {
      let code = 0, first = 0, index = 0;
      for (let n = 1; n < 16; n++) {
        code |= bits(1);
        if (code - count[n] < first) return symbols[index + code - first];
        index += count[n]; first = (first + count[n]) << 1; code <<= 1;
      }
      throw new Unreadable(BROKEN);
    };
    const room = (n) => { if (size + n > out.length) { if (size + n > LARGEST) throw new Unreadable(BROKEN); const big = new Uint8Array(Math.max(out.length * 2, size + n)); big.set(out); out = big; } };
    let last;
    do {
      last = bits(1);
      const kind = bits(2);
      if (kind === 0) {
        hold = have = 0;
        const n = src[at] | src[at + 1] << 8, check = src[at + 2] | src[at + 3] << 8; at += 4;
        if ((n ^ check) !== 65535 || at + n > src.length) throw new Unreadable(BROKEN); room(n); out.set(src.subarray(at, at + n), size); size += n; at += n;
        continue;
      }
      if (kind === 3) throw new Unreadable(BROKEN);
      let letters, distances;
      if (kind === 1) { letters = tree(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))); distances = tree(Array(30).fill(5)); }
      else {
        const a = bits(5) + 257, b = bits(5) + 1, c = bits(4) + 4;
        if (a > 286 || b > 30) throw new Unreadable(BROKEN);
        const order = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15], small = Array(19).fill(0);
        for (let i = 0; i < c; i++) small[order[i]] = bits(3);
        const t = tree(small, 2), all = [];
        while (all.length < a + b) {
          const s = symbol(t);
          if (s < 16) all.push(s);
          else { if (s === 16 && !all.length) throw new Unreadable(BROKEN); const v = s === 16 ? all[all.length - 1] : 0; let n = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); while (n--) all.push(v); }
        }
        if (all.length > a + b || !all[256]) throw new Unreadable(BROKEN);
        letters = tree(all.slice(0, a), 1); distances = tree(all.slice(a), 1);
      }
      for (;;) {
        const s = symbol(letters);
        if (s < 256) { room(1); out[size++] = s; } else if (s === 256) break;
        else {
          if (s > 285) throw new Unreadable(BROKEN);
          const n = LEN[s - 257] + bits(LX[s - 257]), d = symbol(distances), back = d < 30 ? DST[d] + bits(DX[d]) : Infinity;
          if (back > size) throw new Unreadable(BROKEN);
          room(n); for (let i = 0; i < n; i++, size++) out[size] = out[size - back];
        }
      }
    } while (!last);
    return out.subarray(0, size);
  }

  /* like Android: the last mark whose comment ends with the file, or two readers could see two different lists */
  function last(b, v) {
    for (let i = b.length - 22, low = Math.max(0, b.length - 65557); i >= low; i--)
      if (b[i] === 80 && b[i + 1] === 75 && b[i + 2] === 5 && b[i + 3] === 6 && i + 22 + v.getUint16(i + 20, true) === b.length) return i;
    throw new Unreadable(FOREIGN);
  }
  function entries(b, v) {
    const end = last(b, v);
    const count = v.getUint16(end + 10, true), start = v.getUint32(end + 16, true), files = new Map();
    for (let i = 0, at = start; i < count; i++) {
      if (v.getUint32(at, true) !== 0x02014b50) throw new Unreadable(BROKEN);
      const n = v.getUint16(at + 28, true), name = utf8.decode(b.subarray(at + 46, at + 46 + n));
      if (!files.has(name)) files.set(name, [v.getUint16(at + 10, true), v.getUint32(at + 20, true), v.getUint32(at + 42, true)]);
      at += 46 + n + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    }
    return { files, start };
  }
  function member(b, v, [method, packed, local]) {
    const from = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true), body = b.subarray(from, from + packed);
    if (method === 0) return body;
    if (method !== 8) throw new Unreadable(BROKEN);
    return inflate(body);
  }

  function manifest(raw) {
    const v = new DataView(raw.buffer, raw.byteOffset, raw.byteLength), strings = [], out = [];
    if (raw.length < 8 || v.getUint16(0, true) !== 3) throw new Unreadable("la fiche de l'application est illisible");
    let ids = [], at = 8;
    while (at + 8 <= raw.length) {
      const kind = v.getUint16(at, true), head = v.getUint16(at + 2, true), size = v.getUint32(at + 4, true);
      if (size < 8 || at + size > raw.length) break;
      if (head < 8 || head > size) throw new Unreadable(BROKEN);
      if (kind === 1) {
        const count = v.getUint32(at + 8, true), flags = v.getUint32(at + 16, true), body = v.getUint32(at + 20, true);
        for (let i = 0; i < count; i++) {
          let p = at + body + v.getUint32(at + head + 4 * i, true), n;
          if (flags & 256) {
            p += v.getUint8(p) & 128 ? 2 : 1; n = v.getUint8(p++);
            if (n & 128) n = (n & 127) << 8 | v.getUint8(p++);
            strings.push(utf8.decode(raw.subarray(p, p + n)));
          } else {
            n = v.getUint16(p, true); p += 2;
            if (n & 32768) { n = (n & 32767) << 16 | v.getUint16(p, true); p += 2; }
            strings.push(utf16.decode(raw.subarray(p, p + 2 * n)));
          }
        }
      } else if (kind === 0x180) ids = Array.from({ length: (size - head) >> 2 }, (_, i) => v.getUint32(at + head + 4 * i, true));
      else if (kind === 0x102) {
        const name = v.getUint32(at + 20, true), first = v.getUint16(at + 24, true), step = v.getUint16(at + 26, true), n = v.getUint16(at + 28, true), found = {};
        for (let i = 0; i < n; i++) {
          const p = at + 16 + first + i * step, key = v.getUint32(p + 4, true), plain = v.getUint32(p + 8, true), value = v.getUint32(p + 16, true), index = v.getUint8(p + 15) === 3 ? value : plain;
          const label = ids[key] === NAME ? "name" : ids[key] === PERMISSION ? "permission" : strings[key] ?? "";
          if (index < strings.length && !(label in found)) found[label] = strings[index];
        }
        if (name < strings.length) out.push([strings[name], found]);
      }
      at += size;
    }
    return out;
  }

  function signed(b, v, start) {
    if (start < 32 || latin(b.subarray(start - 16, start)) !== "APK Sig Block 42") return [];
    const long = (p) => v.getUint32(p, true) + v.getUint32(p + 4, true) * 4294967296, stop = start - 24, seen = {};
    let at = start - long(stop);
    while (at >= 0 && at < stop) { const n = long(at); seen[v.getUint32(at + 8, true)] = at + 12; at += 8 + n; }
    return [0x1b93ad61, 0xf05368c0, 0x7109871a].filter((tag) => seen[tag]).map((tag) => {
      let p = seen[tag] + 12;
      p += 4 + v.getUint32(p, true);
      return b.subarray(p + 8, p + 8 + v.getUint32(p + 4, true));
    });
  }
  function der(b, at) {
    let n = b[at + 1], p = at + 2;
    if (n & 128) { let k = n & 127; n = 0; while (k--) n = n * 256 + b[p++]; }
    return [b[at], p, p + n];
  }
  function oldSigned(b, v, files) {
    const out = [];
    for (const [name, entry] of files) if (/^META-INF\/[^/]+\.(?:RSA|DSA|EC)$/.test(name)) {
      const s = member(b, v, entry);
      let p = der(s, der(s, der(s, 0)[1])[2])[1];
      p = der(s, p)[1];
      while (p < s.length) { const [tag, inner, stop] = der(s, p); if (tag === 0xa0) { out.push(s.subarray(inner, der(s, inner)[2])); break; } p = stop; }
    }
    return out;
  }

  /* SHA-256, needed even where the browser's own is locked (plain files, old phones). */
  const K = (() => { const k = []; for (let n = 2; k.length < 64; n++) { let prime = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) prime = false; if (prime) k.push((Math.cbrt(n) % 1) * 4294967296 >>> 0); } return k; })();
  function sha256(m) {
    const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19], padded = new Uint8Array(((m.length + 8) >> 6 << 6) + 64), w = new Uint32Array(64);
    padded.set(m); padded[m.length] = 128;
    const v = new DataView(padded.buffer), rot = (x, n) => x >>> n | x << (32 - n);
    v.setUint32(padded.length - 8, m.length / 536870912 >>> 0); v.setUint32(padded.length - 4, m.length << 3 >>> 0);
    for (let at = 0; at < padded.length; at += 64) {
      for (let i = 0; i < 64; i++) w[i] = i < 16 ? v.getUint32(at + 4 * i) : w[i - 16] + (rot(w[i - 15], 7) ^ rot(w[i - 15], 18) ^ w[i - 15] >>> 3) + w[i - 7] + (rot(w[i - 2], 17) ^ rot(w[i - 2], 19) ^ w[i - 2] >>> 10);
      let [a, b, c, d, e, f, g, j] = h;
      for (let i = 0; i < 64; i++) {
        const x = j + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + (e & f ^ ~e & g) + K[i] + w[i] | 0, y = (rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + (a & b ^ a & c ^ b & c) | 0;
        j = g; g = f; f = e; e = d + x | 0; d = c; c = b; b = a; a = x + y | 0;
      }
      [a, b, c, d, e, f, g, j].forEach((x, i) => { h[i] = h[i] + x | 0; });
    }
    return h.map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
  }

  function read(buffer) {
    const b = new Uint8Array(buffer), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    let nodes, makers, cert;
    try {
      const { files, start } = entries(b, v);
      if (!files.has("AndroidManifest.xml")) throw new Unreadable([...files.keys()].some((n) => n.endsWith(".apk")) ? "plusieurs fichiers sont emballés ensemble" : FOREIGN);
      nodes = manifest(member(b, v, files.get("AndroidManifest.xml")));
      const all = [...signed(b, v, start), ...oldSigned(b, v, files)];
      cert = all[0];
      makers = [...new Set(all.map(sha256))];       /* each version of Android looks at one of them */
    } catch (error) { throw error instanceof Unreadable ? error : new Unreadable(BROKEN); }
    const asked = [], services = [], actions = [];
    let pack = "";
    for (const [name, a] of nodes) {
      if (name === "manifest") pack ||= a.package ?? "";
      else if ((name === "uses-permission" || name === "uses-permission-sdk-23") && a.name) asked.push(a.name);
      else if ((name === "service" || name === "receiver") && a.permission) services.push(a.permission);
      else if (name === "action" && a.name) actions.push(a.name);
    }
    if (!pack) throw new Unreadable("la fiche de l'application est illisible");
    const short = (list) => [...new Set(list.filter((x) => x.startsWith("android.permission.")).map((x) => x.slice(x.lastIndexOf(".") + 1)))].sort();
    const maker = makers[0] ?? "";
    return { package: pack, asked: short(asked), holds: short(services), actions: [...new Set(actions)].sort(), maker, makers, trial: (cert ? latin(cert).includes("Android Debug") : false) || GUIDE.public_keys.includes(maker) };
  }

  /* A big file is not loaded whole: the list of its contents, the signatures and the manifest are enough. They are put back together as a small file for read(). */
  async function gather(file) {
    if (file.size < 4e6) return file.arrayBuffer();
    const bytes = async (from, to) => new Uint8Array(await file.slice(from, to).arrayBuffer()), view = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
    const tail = await bytes(file.size - 65557, file.size), tv = view(tail), end = last(tail, tv), start = tv.getUint32(end + 16, true), stop = file.size - tail.length + end;
    if (start > stop || stop - start > 5e7) throw new Unreadable(BROKEN);
    const list = await bytes(start, stop), lv = view(list), out = [];
    let size = 0, seen = false;
    const add = (b) => { out.push(b); size += b.length; };
    try {
      for (let i = 0, at = 0; i < tv.getUint16(end + 10, true); i++) {
        if (lv.getUint32(at, true) !== 0x02014b50) throw new Unreadable(BROKEN);
        const n = lv.getUint16(at + 28, true), name = utf8.decode(list.subarray(at + 46, at + 46 + n)), main = name === "AndroidManifest.xml" && !seen;
        if (main || /^META-INF\/[^/]+\.(?:RSA|DSA|EC)$/.test(name)) {
          seen ||= main;
          const local = lv.getUint32(at + 42, true), head = view(await bytes(local, local + 30));
          const body = await bytes(local, local + 30 + head.getUint16(26, true) + head.getUint16(28, true) + Math.min(lv.getUint32(at + 20, true), LARGEST));
          lv.setUint32(at + 42, size, true); add(body);
        }
        at += 46 + n + lv.getUint16(at + 30, true) + lv.getUint16(at + 32, true);
      }
      const foot = start >= 32 ? await bytes(start - 24, start) : new Uint8Array(0);
      if (latin(foot.subarray(8)) === "APK Sig Block 42") add(await bytes(Math.max(0, start - view(foot).getUint32(0, true) - 8), start));
    } catch (error) { throw error instanceof Unreadable ? error : new Unreadable(BROKEN); }
    const close = tail.slice(end), whole = new Uint8Array(size + list.length + close.length);
    view(close).setUint32(16, size, true);
    let at = 0;
    for (const b of [...out, list, close]) { whole.set(b, at); at += b.length; }
    return whole.buffer;
  }

  function powers(app) {
    const have = new Set([...app.asked, ...app.holds]);
    return GUIDE.powers.filter((p) => p.needs.split(" ").some((n) => have.has(n))).map((p) => p.id);
  }
  function chance(app) {
    const m = GUIDE.model;
    if (!m) return 0;
    return m.bias + app.asked.reduce((s, k) => s + (m.weights[k] ?? 0), 0) + m.count * Math.min(app.asked.length, 40);
  }
  function judge(app) {
    const got = powers(app), known = GUIDE.official[app.package], took = new Set(got);
    if (known && known.makers.includes(app.maker) && (app.makers ?? []).some((m) => !known.makers.includes(m))) return { verdict: "mefiance", name: known.name, powers: got, why: "mixte" };
    if (known) { const same = known.makers.includes(app.maker); return { verdict: same ? "officielle" : "fausse", name: known.name, powers: same ? [] : got }; }
    const copy = GUIDE.copies[app.package.toLowerCase()];
    if (copy) return { verdict: "fausse", name: copy, powers: got };
    const codes = took.has("sms") || took.has("notifications"), hands = ["masque", "installe", "admin"].some((k) => took.has(k));
    let verdict = "rien", why = "";
    if ((took.has("ecran") && (codes || hands)) || (codes && (took.has("masque") || took.has("installe")))) verdict = "dangereuse";
    else if (["ecran", "sms", "admin"].some((k) => took.has(k))) verdict = "mefiance";
    else if (app.trial || chance(app) >= (GUIDE.model?.limit ?? 1e9)) { verdict = "mefiance"; why = app.trial ? "cle" : "profil"; }
    else if (took.has("installe")) verdict = "a_verifier";
    return { verdict, name: "", powers: got, ...(why ? { why } : {}) };
  }

  return { read, gather, powers, chance, judge, sha256, inflate, Unreadable, GUIDE };
})();
if (typeof module !== "undefined") module.exports = Applis;
