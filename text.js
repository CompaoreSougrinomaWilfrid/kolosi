/* From a message to numbers. Twin of src/fedbridge/text.py: same tokens, same hashes, same features. */
"use strict";
const Texte = (() => {
  const BUCKETS = 1 << 16;
  /* letters of other alphabets that look like ours, from Unicode's list of confusable characters */
  const FROM = "ıſƅƍƽǀɑɡɣɩɪɯʀʋʏʝͺαβγεζηικμνορστυχωϒϝϱϲϳϻавгекмнорстухьѕіјѡѵүһҽӏԁԍԛԝագզհոռստցքօଠഠဝყჿሀዐᏻᏼᐯᑌᑭᑯᑲᒍᒪᕁᕼᕽᖇᖯᖴᗅᗞᗪᗰᗷᚷᛁᛕᛖᴄᴏᴑᴜᴠᴡᴢᴦᶃᶌẝỿℐℑℽⲅⲏⲓⲕⲙⲛⲟⲣⲥⲧⲩⲭⳑⴸⴹⵏⵔⵕⵝꓐꓑꓒꓓꓔꓖꓗꓙꓚꓜꓝꓟꓠꓡꓢꓣꓦꓧꓪꓫꓬꓮꓰꓲꓳꓴꙇꛟꜱꞙꞟꞵꬲꬵꬽꭇꭈꭎꭒꭓꭚꭰꭱꭲꭵꭹꭺꭻꭼꮁꮃꮇꮋꮍꮐꮒꮓꮟꮢꮤꮥꮩꮪꮮꮯꮲꮶꮷ";
  const TO = "ifbgslagyiiwruyjiabyeznikmvopotuxwyfpcjmabrekmhopctyxbsijwvyheidgqwwqqhnnusgfooooyouogbvupdbjlxhxrbfaddmbxlkmcoouvwzrgyfyllyrhlkmnopctyxlveloqxbpddtgkjczfmnlsrvhwxyaelouivsfubeforruuxydrtiyajerwmhyghzbrwsvslcpkd";
  const LOOKALIKES = new Map([...FROM].map((c, i) => [c, TO[i]]));
  const PLACES = [
    [/<(?:phone|phone_number|tel)>|\[numero\]/g, " <tel> "],
    [/<(?:amount|somme)>|\[montant\]/g, " <somme> "],
    [/\[(?:lien|link|url)[^\]]*\]/g, " <url> "],
    [/<email_address>/g, " <mail> "],
    [/<date_time>/g, " <date> "],
    [/<(?:us_[a-z_]+|uk_nhs|medical_license|ip_address|code|id)>|\[(?:code|id)\]/g, " <nb> "],
    [/<(?!(?:url|tel|somme|ussd|date|nb|mail)>)[a-z_]+>|\[[^\]]{0,40}\]/g, " "],
  ];
  const MONEY = "(?:f ?cfa|fcfa|cfa|xof|frs?|francs?|mts?|mzn|meticais|tshs?|tzs|mk|mwk|ngn|naira|ksh|kes|usd|eur|euros?|gbp|dollars?)";
  const LINKS = [
    [/[a-z0-9.+_-]+@[a-z0-9-]+\.[a-z0-9.-]+/g, " <mail> "],
    [/(?:https?: ?\/\/|www\.)[^ ]+/g, " <url> "],
    [/\b[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.(?:(?:com|net|org|info|top|xyz|online|site|shop|club|app|link|live|icu|vip|io|ly|gd|cc|tk|ml|ga|cf|gq|fr|uk|us|ru|cn|ci|bf|sn|bj|tg|ng|tz|mz|mw|ke|za|host|store|cloud|page|dev|bio|gle|web)\b(?:\/[^ ]*)?|(?:me|co|in|to)\/[^ ]*)/g, " <url> "],
    [/[*#]\d[\d*#]*/g, " <ussd> "],
  ];
  const NUMBERS = [
    [new RegExp(`(?:\\b${MONEY}|[$£€₦]) ?\\d(?:[\\d., ]*\\d)?`, "g"), " <somme> "],
    [new RegExp(`\\d[\\d., ]*(?:(?:${MONEY}|f)(?![a-z])|[$£€₦])`, "g"), " <somme> "],
    [/\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b|\b\d{1,2} ?[:h] ?\d{2}(?::\d{2})?\b/g, " <date> "],
    [/\+?\d(?:[ .-]?[\dx]){6,}/g, " <tel> "],
    [/\d[\d.,]*|x{4,}|\*{3,}/g, " <nb> "],
  ];
  const HIDDEN = /[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g;
  const SPACE = /[\u0000-\u0020\u007f-\u00a0\u1680\u2000-\u200a\u2028-\u202f\u205f\u3000]+/g;
  const SPLIT = /\b(?:[a-z][ .\-_]){3,}[a-z]\b/g;
  const WORD = /<(?:url|tel|somme|ussd|date|nb|mail)>|[\p{L}\p{N}]+/gu;
  const LEET = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", "@": "a", $: "s" };
  const letter = (c) => c >= "a" && c <= "z" && c.length === 1;
  const sign = (c) => c !== undefined && (letter(c) || (c >= "0" && c <= "9"));

  function unleet(s) {
    const out = s.split("");
    for (let i = 0; i < s.length; i++) {
      if (!(s[i] in LEET)) continue;
      const before = i > 0 && letter(s[i - 1]), after = i + 1 < s.length && letter(s[i + 1]);
      const three = (a) => a >= 0 && a + 3 <= s.length && letter(s[a]) && letter(s[a + 1]) && letter(s[a + 2]);
      if ((before && after) || (!(i > 0 && sign(s[i - 1])) && three(i + 1)) || (i > 2 && three(i - 3) && !sign(s[i + 1]))) out[i] = LEET[s[i]];
    }
    return out.join("");
  }

  /* a long message is read in parts that overlap: a trap at its end weighs as much as on its own */
  const PART = 2000, STEP = 1500, READ = 12000;
  function parts(message) {
    const s = Array.from(message), out = [];
    if (s.length <= PART) return [message];
    for (let i = 0; i < Math.min(s.length, READ) - PART + STEP; i += STEP) out.push(s.slice(i, i + PART).join(""));
    return out;
  }

  function clean(message) {
    let s = Array.from(message).slice(0, PART).join("").normalize("NFKC").replace(/[\u{10000}-\u{10ffff}]/gu, " ").toLowerCase();
    s = s.replace(HIDDEN, "").replace(SPACE, " ");
    s = s.normalize("NFD").replace(/\p{M}/gu, "").replace(/[^\u0000-\u007f]/g, (c) => LOOKALIKES.get(c) ?? c);
    for (const [rule, token] of [...PLACES, ...LINKS]) s = s.replace(rule, token);
    s = unleet(s);
    for (const [rule, token] of NUMBERS) s = s.replace(rule, token);
    s = s.replace(SPLIT, (m) => m.replace(/[ .\-_]/g, ""));
    return s.replace(/([a-z])\1{2,}/g, "$1$1");
  }

  /* Greek letters drawn like ours. The others (µ, Ω, β, π...) are signs and units: a disguise only between two of our letters */
  const DRAWN = "\u0391\u0392\u0395\u0396\u0397\u0399\u039a\u039c\u039d\u039f\u03a1\u03a4\u03a5\u03a7\u03b1\u03b5\u03b7\u03b9\u03ba\u03bd\u03bf\u03c1\u03c4\u03c5\u03c7\u03f2\u03f3";
  const FOREIGN = "[\u0400-\u058f\u10a0-\u10ff\u13a0-\u167f\u2c80-\u2cff\u2d30-\u2d7f\ua4d0-\ua4ff\uab70-\uabbf]";
  const MIXED = new RegExp(`[a-zA-Z](?:${FOREIGN}|[${DRAWN}])|(?:${FOREIGN}|[${DRAWN}])[a-zA-Z]|[a-zA-Z][\u0370-\u03ff][a-zA-Z]`), ALONE = new RegExp(FOREIGN, "g");
  const INSIDE = /[a-z][\u00ad\u200b-\u200f\u2060-\u206f\ufeff]+[a-z]/;
  const SPELLED = /(?:^|[^a-z0-9])(?:[a-z][ .\-_]){3,}[a-z](?![a-z0-9])/g;

  function disguise(message) {
    const raw = Array.from(message).slice(0, PART).join("").normalize("NFKC"), s = raw.toLowerCase(), bare = raw.normalize("NFD").replace(/\p{M}/gu, "");
    if (INSIDE.test(s)) return "des caractères invisibles sont glissés dans les mots";
    const alone = bare.match(ALONE) ?? [];       /* a true Russian or Armenian word has letters that ours do not have */
    if (MIXED.test(bare) || (alone.length && alone.every((c) => LOOKALIKES.has(c.toLowerCase())) && (bare.match(/[a-zA-Z]/g) ?? []).length > 9)) return "des lettres d'un autre alphabet imitent les nôtres";
    return (s.match(SPELLED) ?? []).length > 1 ? "des mots sont écrits lettre par lettre" : "";
  }

  const words = (cleaned) => cleaned.match(WORD) ?? [];

  function fnv(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      h = Math.imul(h ^ (c & 255), 16777619);
      h = Math.imul(h ^ (c >> 8), 16777619);
    }
    return h >>> 0;
  }

  /* [bucket, position of its word] */
  function pieces(tokens) {
    const out = [];
    tokens.forEach((w, i) => {
      if (w[0] !== "<") {
        const padded = ` ${w} `;
        for (let n = 2; n <= 5; n++) for (let j = 0; j + n <= padded.length; j++) out.push([fnv(padded.slice(j, j + n)) % BUCKETS, i]);
        out.push([fnv("w:" + w) % BUCKETS, i]);
      }
      if (i && !(w[0] === "<" && tokens[i - 1][0] === "<")) out.push([fnv("b:" + tokens[i - 1] + "|" + w) % BUCKETS, i]);
    });
    return out;
  }

  return { READ, parts, BUCKETS, LOOKALIKES, clean, words, pieces, fnv, disguise };
})();
if (typeof module !== "undefined") module.exports = Texte;
