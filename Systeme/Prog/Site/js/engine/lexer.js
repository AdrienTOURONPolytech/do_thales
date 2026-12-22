/* Révisions Prog Système : moteur « C simulé ».
   lexer.js : découpage en jetons (lexèmes) et préprocesseur (#include, #define, #if…). */
(function (G) {
'use strict';
const CC = G.CC;

const KEYWORDS = new Set(['auto', 'break', 'case', 'char', 'const', 'continue', 'default', 'do', 'double',
  'else', 'enum', 'extern', 'float', 'for', 'goto', 'if', 'inline', 'int', 'long', 'register', 'restrict',
  'return', 'short', 'signed', 'sizeof', 'static', 'struct', 'switch', 'typedef', 'union', 'unsigned', 'void',
  'volatile', 'while', '_Bool', '_Alignof', '_Static_assert', '_Noreturn', '__restrict', '__inline',
  '__attribute__', '__extension__', 'typeof', '__typeof__']);
CC.KEYWORDS = KEYWORDS;

const PUNCTS = ['<<=', '>>=', '...', '->', '++', '--', '<<', '>>', '<=', '>=', '==', '!=', '&&', '||', '+=', '-=',
  '*=', '/=', '%=', '&=', '^=', '|=', '##', '[', ']', '(', ')', '{', '}', '.', '&', '*', '+', '-', '~', '!',
  '/', '%', '<', '>', '^', '|', '?', ':', ';', '=', ',', '#'];

const ESC = { n: 10, t: 9, r: 13, '0': 0, '\\': 92, "'": 39, '"': 34, a: 7, b: 8, f: 12, v: 11, '?': 63, e: 27 };

function utf8(cp) {
  if (cp < 0x80) return [cp];
  if (cp < 0x800) return [0xc0 | (cp >> 6), 0x80 | (cp & 63)];
  if (cp < 0x10000) return [0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63)];
  return [0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63)];
}
CC.utf8 = utf8;

/* ---------- Lexer ---------- */
const BADCH = /[ «»‘’“”–—´﻿​…×÷]/;
const isIdStart = (ch) => /[A-Za-z_]/.test(ch) || (ch >= 'À' && !BADCH.test(ch));
const isIdChar = (ch) => /[A-Za-z0-9_]/.test(ch) || (ch >= 'À' && !BADCH.test(ch));

// nom de la fonction dont on est en train de lire le corps (pour « In function 'main': »)
function enclosingFunc(toks) {
  let depth = 0, cand = null, cur = null;
  for (let k = 0; k < toks.length; k++) {
    const t = toks[k];
    if (t.k !== 'p') continue;
    if (t.s === '{') {
      if (depth === 0) {
        cur = null;
        if (k > 0 && toks[k - 1].s === ')') {
          let d = 0, j = k - 1;
          for (; j >= 0; j--) { if (toks[j].s === ')') d++; else if (toks[j].s === '(') { d--; if (d === 0) break; } }
          if (j > 0 && toks[j - 1].k === 'id') cur = toks[j - 1].s;
        }
        cand = cur;
      }
      depth++;
    } else if (t.s === '}') { depth = Math.max(0, depth - 1); if (depth === 0) cand = null; }
  }
  return depth > 0 ? cand : null;
}
function lex(src, file, diags) {
  const toks = [];
  let i = 0, line = 1, col = 1, ws = false, bol = true;
  const n = src.length;
  const err = (l, c, fr, gcc, extra) => CC.fail({ line: l, col: c, file }, fr, gcc, extra);
  const adv = (k) => { for (let q = 0; q < k; q++) { if (src[i] === '\n') { line++; col = 1; } else col++; i++; } };
  while (i < n) {
    const c = src[i];
    // continuation de ligne
    if (c === '\\' && (src[i + 1] === '\n' || (src[i + 1] === '\r' && src[i + 2] === '\n'))) {
      i += src[i + 1] === '\r' ? 3 : 2; line++; col = 1; continue;
    }
    if (c === '\n') { i++; line++; col = 1; bol = true; ws = true; continue; }
    if (c === ' ' || c === '\t' || c === '\r' || c === '\f' || c === '\v') { i++; col++; ws = true; continue; }
    if (c === '/' && src[i + 1] === '/') {
      while (i < n && src[i] !== '\n') { if (src[i] === '\\' && src[i + 1] === '\n') { i += 2; line++; col = 1; continue; } i++; col++; }
      ws = true; continue;
    }
    if (c === '/' && src[i + 1] === '*') {
      const l0 = line, c0 = col;
      adv(2);
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) adv(1);
      if (i >= n) err(l0, c0, 'Commentaire /* jamais fermé : il manque le */ final.', 'unterminated comment');
      adv(2); ws = true; continue;
    }
    const sl = line, sc = col;
    const push = (k, s, extra) => {
      const t = { k, s, line: sl, col: sc, ecol: sc + s.length, file, ws, bol };
      if (extra) Object.assign(t, extra);
      toks.push(t); ws = false; bol = false; return t;
    };
    // préfixes de chaînes larges (L"…", u8"…") : traités plus bas avec les chaînes
    let prefix = '';
    if ((c === 'L' || c === 'U' || c === 'u') && (src[i + 1] === '"' || src[i + 1] === "'")) prefix = c;
    else if (c === 'u' && src[i + 1] === '8' && src[i + 2] === '"') prefix = 'u8';
    // identifiants (lettres accentuées acceptées comme gcc ≥ 10)
    if (!prefix && isIdStart(c)) {
      let j = i + 1;
      while (j < n && isIdChar(src[j])) j++;
      const s = src.slice(i, j); col += j - i; i = j;
      push('id', s);
      continue;
    }
    // nombres (pp-number)
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      let j = i + 1;
      while (j < n) {
        const d = src[j];
        if (/[0-9A-Za-z_.]/.test(d)) { j++; continue; }
        if ((d === '+' || d === '-') && /[eEpP]/.test(src[j - 1]) && !/^0[xX]/.test(src.slice(i, j)) || ((d === '+' || d === '-') && /[pP]/.test(src[j - 1]))) { j++; continue; }
        break;
      }
      const s = src.slice(i, j); col += j - i; i = j;
      push('num', s);
      continue;
    }
    // caractères et chaînes
    const q = src[i + prefix.length];
    if (q === '"' || q === "'") {
      const start = i;
      adv(prefix.length + 1);
      const bytes = [];
      while (true) {
        if (i >= n || src[i] === '\n') {
          // gcc : un avertissement du préprocesseur puis l'erreur, soulignée jusqu'à la fin de la ligne
          const func = enclosingFunc(toks);
          if (diags) diags.push(Object.assign(CC.Diag('warning', { file, line: sl, col: sc, ecol: sc + 1 }, '', `missing terminating ${q} character`), func ? { func } : {}));
          CC.fail({ line: sl, col: sc, ecol: Math.max(col, sc + 1), file }, q === '"' ? 'Chaîne de caractères non terminée : il manque le guillemet " fermant (sur la même ligne).'
            : "Caractère non terminé : il manque l'apostrophe ' fermante.",
          `missing terminating ${q} character`, func ? { func } : undefined);
        }
        const d = src[i];
        if (d === q) { adv(1); break; }
        if (d === '\\') {
          const e = src[i + 1];
          if (e === 'x') {
            let j = i + 2, v = 0, cnt = 0;
            while (j < n && /[0-9a-fA-F]/.test(src[j])) { v = v * 16 + parseInt(src[j], 16); j++; cnt++; }
            if (!cnt) err(line, col, "Séquence \\x sans chiffre hexadécimal.", '\\x used with no following hex digits');
            bytes.push(v & 255); adv(j - i); continue;
          }
          if (/[0-7]/.test(e)) {
            let j = i + 1, v = 0, cnt = 0;
            while (j < n && cnt < 3 && /[0-7]/.test(src[j])) { v = v * 8 + (src.charCodeAt(j) - 48); j++; cnt++; }
            bytes.push(v & 255); adv(j - i); continue;
          }
          if (e in ESC) { bytes.push(ESC[e]); adv(2); continue; }
          if (e === '\n') { adv(2); continue; }
          (diags || []).push(CC.Diag('warning', { line, col, file }, `Séquence d'échappement inconnue « \\${e} » : le \\ est ignoré.`, `unknown escape sequence: '\\${e}'`));
          adv(1); continue;
        }
        const cp = src.codePointAt(i);
        for (const b of utf8(cp)) bytes.push(b);
        adv(cp > 0xffff ? 2 : 1);
      }
      const s = src.slice(start, i);
      if (q === '"') push('str', s, { bytes, prefix });
      else {
        if (bytes.length === 0) err(sl, sc, "Caractère vide '' : il faut exactement un caractère entre les apostrophes.", 'empty character constant');
        let v;
        if (bytes.length === 1) v = (bytes[0] << 24) >> 24;
        else {
          (diags || []).push(CC.Diag('warning', { line: sl, col: sc, file }, `Plusieurs caractères entre apostrophes (${s}) : un char ne contient qu'un seul caractère. Pour du texte, utilise des guillemets "…".`, 'multi-character character constant'));
          v = 0; for (const b of bytes.slice(-4)) v = ((v << 8) | b) | 0;
        }
        push('chr', s, { v, bytes, prefix });
      }
      continue;
    }
    // ponctuation
    let p = null;
    for (const cand of PUNCTS) if (src.startsWith(cand, i)) { p = cand; break; }
    if (p) { col += p.length; i += p.length; push('p', p); continue; }
    // caractère parasite
    const cp = src.codePointAt(i);
    const ch = String.fromCodePoint(cp);
    const names = { 0xa0: 'espace insécable', 0xab: 'guillemet français «', 0xbb: 'guillemet français »',
      0x2018: 'apostrophe typographique ‘', 0x2019: 'apostrophe typographique ’', 0x201c: 'guillemet typographique “',
      0x201d: 'guillemet typographique ”', 0x2013: 'tiret demi-cadratin –', 0x2014: 'tiret cadratin —', 0xfeff: 'marque invisible (BOM)', 0x200b: 'espace de largeur nulle' };
    const bytesU = '\\' + utf8(cp)[0].toString(8);
    if (cp < 128) {
      err(sl, sc, `Caractère « ${ch} » inattendu ici : il n'a pas de sens en C à cet endroit.`, `stray '${ch}' in program`);
    }
    err(sl, sc, `Caractère spécial ${names[cp] ? '(' + names[cp] + ') ' : '« ' + ch + ' » '}dans le code : c'est souvent un copier-coller depuis un PDF ou un traitement de texte. Retape-le au clavier${cp === 0x201c || cp === 0x201d ? ' avec des guillemets droits "' : cp === 0x2019 || cp === 0x2018 ? " avec une apostrophe droite '" : ''}.`, `stray '${bytesU}' in program`);
  }
  // gcc situe la « fin de fichier » sur le premier jeton de la dernière ligne qui en contient
  let eofAt = null;
  if (toks.length) {
    const last = toks[toks.length - 1];
    let j = toks.length - 1;
    while (j > 0 && toks[j - 1].line === last.line) j--;
    eofAt = toks[j];
  }
  toks.push(eofAt ? { k: 'eof', s: '', line: eofAt.line, col: eofAt.col, ecol: eofAt.ecol, file, ws: true, bol: true }
    : { k: 'eof', s: '', line, col, ecol: col, file, ws: true, bol: true });
  return toks;
}
CC.lex = lex;

/* ---------- Nombres ---------- */
// Renvoie { isFloat, v (number | bigint), kind } où kind décrit le type (int, uint, long, ulong, llong, ullong, float, double, ldouble)
function parseNumber(s, loc, M) {
  const err = (fr, gcc) => CC.fail(loc, fr, gcc);
  const lower = s.toLowerCase();
  const isHex = /^0x/.test(lower);
  const isFloat = isHex ? /[.p]/.test(lower) : /[.e]/.test(lower) && !/^0x/.test(lower);
  if (isFloat) {
    const m = /^([0-9.]*(?:e[+-]?[0-9]+)?)([fl]?)$/.exec(lower);
    if (!m || m[1] === '' || m[1] === '.') err(`Nombre décimal mal écrit : « ${s} ».`, `invalid suffix on floating constant`);
    const v = parseFloat(m[1]);
    const kind = m[2] === 'f' ? 'float' : m[2] === 'l' ? 'ldouble' : 'double';
    return { isFloat: true, v: kind === 'float' ? Math.fround(v) : v, kind };
  }
  const m = /^(0x[0-9a-f]+|0b[01]+|0[0-7]*|[1-9][0-9]*)(u|ul|lu|ull|llu|l|ll)?$/.exec(lower);
  if (!m) {
    if (/^0[0-9]+$/.test(lower)) err(`« ${s} » commence par 0 : en C c'est un nombre en base 8 (octal), et 8 ou 9 y sont interdits. Enlève le 0 initial.`, `invalid digit "${/[89]/.exec(s)[0]}" in octal constant`);
    err(`Nombre mal écrit : « ${s} » (suffixe ou chiffre invalide).`, `invalid suffix "${s.replace(/^[0-9a-fA-FxX]+/, '')}" on integer constant`);
  }
  const digits = m[1];
  let big;
  if (digits.startsWith('0x')) big = BigInt(digits);
  else if (digits.startsWith('0b')) big = BigInt(digits);
  else if (digits.length > 1 && digits[0] === '0') big = BigInt('0o' + digits.slice(1));
  else big = BigInt(digits);
  const suf = m[2] || '';
  const dec = !(digits.startsWith('0x') || digits.startsWith('0b') || (digits.length > 1 && digits[0] === '0'));
  const LMAX = M.long === 8 ? 2n ** 63n - 1n : 2n ** 31n - 1n;
  const ULMAX = M.long === 8 ? 2n ** 64n - 1n : 2n ** 32n - 1n;
  const fits = (k) => {
    switch (k) {
      case 'int': return big <= 2147483647n;
      case 'uint': return big <= 4294967295n;
      case 'long': return big <= LMAX;
      case 'ulong': return big <= ULMAX;
      case 'llong': return big <= 2n ** 63n - 1n;
      case 'ullong': return big <= 2n ** 64n - 1n;
    }
    return false;
  };
  let cands;
  const u = suf.includes('u'), l2 = suf.includes('ll'), l1 = !l2 && suf.includes('l');
  if (u) cands = l2 ? ['ullong'] : l1 ? ['ulong', 'ullong'] : ['uint', 'ulong', 'ullong'];
  else if (dec) cands = l2 ? ['llong'] : l1 ? ['long', 'llong'] : ['int', 'long', 'llong'];
  else cands = l2 ? ['llong', 'ullong'] : l1 ? ['long', 'ulong', 'llong', 'ullong'] : ['int', 'uint', 'long', 'ulong', 'llong', 'ullong'];
  let kind = cands.find(fits);
  if (!kind) kind = 'ullong';
  const v = big <= 9007199254740991n ? Number(big) : big;
  return { isFloat: false, v, kind };
}
CC.parseNumber = parseNumber;

/* ---------- En-têtes standard connus ---------- */
const NULLM = '((void*)0)';
const STD_HEADERS = {
  'stdio.h': { macros: { NULL: NULLM, EOF: '(-1)', BUFSIZ: '8192', SEEK_SET: '0', SEEK_CUR: '1', SEEK_END: '2', FILENAME_MAX: '4096' }, types: ['size_t', 'FILE', 'ssize_t'] },
  'stdlib.h': { macros: { NULL: NULLM, EXIT_SUCCESS: '0', EXIT_FAILURE: '1', RAND_MAX: '2147483647' }, types: ['size_t'] },
  'string.h': { macros: { NULL: NULLM }, types: ['size_t'] },
  'strings.h': { macros: {}, types: ['size_t'] },
  'stddef.h': { macros: { NULL: NULLM, offsetof: ['t,m', '__builtin_offsetof(t,m)'] }, types: ['size_t', 'ptrdiff_t'] },
  'math.h': { macros: { M_PI: '3.14159265358979323846', M_E: '2.7182818284590452354', M_SQRT2: '1.41421356237309504880',
    M_SQRT1_2: '0.70710678118654752440', M_PI_2: '1.57079632679489661923', M_PI_4: '0.78539816339744830962',
    M_1_PI: '0.31830988618379067154', M_2_PI: '0.63661977236758134308', M_LN2: '0.69314718055994530942',
    M_LN10: '2.30258509299404568402', M_LOG2E: '1.4426950408889634074', M_LOG10E: '0.43429448190325182765',
    NAN: '(__builtin_nanf(""))', INFINITY: '(__builtin_inff())', HUGE_VAL: '(__builtin_huge_val())' }, types: [] },
  'ctype.h': { macros: {}, types: [] },
  'stdbool.h': { macros: { bool: '_Bool', true: '1', false: '0', __bool_true_false_are_defined: '1' }, types: [] },
  'limits.h': { macros: { CHAR_BIT: '8', SCHAR_MIN: '(-128)', SCHAR_MAX: '127', UCHAR_MAX: '255', CHAR_MIN: '(-128)',
    CHAR_MAX: '127', SHRT_MIN: '(-32768)', SHRT_MAX: '32767', USHRT_MAX: '65535', INT_MIN: '(-2147483647-1)',
    INT_MAX: '2147483647', UINT_MAX: '4294967295U', LLONG_MIN: '(-9223372036854775807LL-1LL)',
    LLONG_MAX: '9223372036854775807LL', ULLONG_MAX: '18446744073709551615ULL' }, types: [], model: true },
  'stdint.h': { macros: { INT8_MIN: '(-128)', INT8_MAX: '127', UINT8_MAX: '255', INT16_MIN: '(-32768)', INT16_MAX: '32767',
    UINT16_MAX: '65535', INT32_MIN: '(-2147483647-1)', INT32_MAX: '2147483647', UINT32_MAX: '4294967295U',
    INT64_MIN: '(-9223372036854775807LL-1)', INT64_MAX: '9223372036854775807LL', UINT64_MAX: '18446744073709551615ULL' },
    types: ['int8_t', 'uint8_t', 'int16_t', 'uint16_t', 'int32_t', 'uint32_t', 'int64_t', 'uint64_t', 'intptr_t', 'uintptr_t', 'intmax_t', 'uintmax_t', 'size_t'], model: true },
  'inttypes.h': { macros: { PRId8: '"d"', PRId16: '"d"', PRId32: '"d"', PRIu32: '"u"', PRIx32: '"x"', PRId64: '"ld"', PRIu64: '"lu"', PRIx64: '"lx"' }, types: [], includes: ['stdint.h'] },
  'float.h': { macros: { FLT_MAX: '3.40282346638528859812e+38F', DBL_MAX: '1.79769313486231570815e+308',
    FLT_MIN: '1.17549435082228750797e-38F', DBL_MIN: '2.22507385850720138309e-308', FLT_EPSILON: '1.19209289550781250000e-7F',
    DBL_EPSILON: '2.22044604925031308085e-16', FLT_DIG: '6', DBL_DIG: '15' }, types: [] },
  'assert.h': { macros: { assert: ['e', '((e) ? (void)0 : __builtin_assert_fail(#e, __FILE__, __LINE__, __func__))'] }, types: [] },
  'time.h': { macros: { NULL: NULLM, CLOCKS_PER_SEC: '((long)1000000)' }, types: ['size_t', 'time_t', 'clock_t'] },
  'unistd.h': { macros: { NULL: NULLM }, types: ['size_t', 'ssize_t'] },
  'sys/types.h': { macros: {}, types: ['size_t', 'ssize_t', 'time_t'] },
  'errno.h': { macros: { errno: '(*__builtin_errno())', ENOMEM: '12', EINVAL: '22', ERANGE: '34' }, types: [] },
  'iso646.h': { macros: { and: '&&', or: '||', not: '!', not_eq: '!=' }, types: [] }
};
const UNSUPPORTED = { 'stdarg.h': 'les fonctions variadiques personnalisées (va_list)', 'setjmp.h': 'setjmp/longjmp',
  'sys/socket.h': 'les sockets', 'netinet/in.h': 'les sockets', 'arpa/inet.h': 'les sockets', 'dirent.h': 'le parcours de répertoires', 'poll.h': 'poll()', 'sys/select.h': 'select()', 'complex.h': 'les complexes', 'wchar.h': 'les caractères larges', 'locale.h': 'les locales' };
CC.STD_HEADERS = STD_HEADERS;

/* ---------- Préprocesseur ---------- */
const clone = (t) => Object.assign({}, t);

class PP {
  constructor(opts) {
    this.opts = opts || {};
    this.M = this.opts.model || CC.MODELS.LP64;
    this.files = this.opts.files || {};
    this.macros = new Map();
    this.headers = new Set();
    this.typedefs = new Set();
    this.diags = this.opts.diags || [];
    this.once = new Set();
    this.depth = 0;
    this.define('__STDC__', '1'); this.define('__STDC_VERSION__', '201710L'); this.define('__GNUC__', '13');
    this.define('__linux__', '1'); this.define('__CHAR_BIT__', '8');
    if (this.M.long === 8) { this.define('__x86_64__', '1'); this.define('__LP64__', '1'); }
    else this.define('__i386__', '1');
    for (const d of this.opts.defines || []) {
      const eq = d.indexOf('=');
      if (eq < 0) this.define(d, '1'); else this.define(d.slice(0, eq), d.slice(eq + 1));
    }
  }
  define(name, body) {
    if (Array.isArray(body)) {
      this.macros.set(name, { name, fn: true, params: body[0].split(',').map((s) => s.trim()).filter(Boolean), variadic: false,
        body: lex(body[1], '<interne>').filter((t) => t.k !== 'eof').map((t, k) => Object.assign(t, { ws: k ? t.ws : false })), builtin: true });
      return;
    }
    const toks = lex(String(body), '<interne>').filter((t) => t.k !== 'eof');
    if (toks.length) toks[0].ws = false;
    this.macros.set(name, { name, fn: false, params: [], body: toks, builtin: true });
  }
  addHeader(name, loc) {
    if (this.headers.has(name)) return;
    const h = STD_HEADERS[name];
    this.headers.add(name);
    for (const inc of h.includes || []) this.addHeader(inc, loc);
    for (const [k, v] of Object.entries(h.macros)) this.define(k, v);
    if (name === 'limits.h') {
      const L = this.M.long === 8;
      this.define('LONG_MIN', L ? '(-9223372036854775807L-1L)' : '(-2147483647L-1L)');
      this.define('LONG_MAX', L ? '9223372036854775807L' : '2147483647L');
      this.define('ULONG_MAX', L ? '18446744073709551615UL' : '4294967295UL');
    }
    if (name === 'stdint.h') this.define('SIZE_MAX', this.M.long === 8 ? '18446744073709551615UL' : '4294967295U');
    for (const t of h.types) this.typedefs.add(t);
  }
  // pre : en-têtes traités avant le fichier, comme « gcc -include sujet.h » (sans décaler ses numéros de ligne)
  run(file, src, pre) {
    const out = [];
    for (const n of pre || []) if (Object.prototype.hasOwnProperty.call(this.files, n)) this.processFile(n, this.files[n], out, null);
    this.processFile(file, src, out, null);
    // gcc situe la « fin de fichier » sur le premier jeton de la dernière ligne du fichier qui en contient
    let j = out.length - 1;
    while (j >= 0 && out[j].file !== file) j--;
    if (j >= 0) {
      const ln = out[j].line;
      while (j > 0 && out[j - 1].file === file && out[j - 1].line === ln) j--;
      const a = out[j];
      out.push({ k: 'eof', s: '', line: a.line, col: a.col, ecol: a.ecol || a.col + 1, file, ws: true, bol: true });
    } else out.push({ k: 'eof', s: '', line: 1, col: 1, file, ws: true, bol: true });
    out[out.length - 1].eofLine = String(src).split('\n').length; // « fichier.c:N: » sans colonne
    return out;
  }
  processFile(file, src, out, incLoc) {
    if (++this.depth > 40) CC.fail(incLoc, `Inclusions en boucle : « ${file} » s'inclut lui-même (directement ou non). Protège le fichier d'en-tête avec #ifndef / #define / #endif.`, '#include nested depth 200 exceeds maximum of 200');
    const toks = lex(src, file, this.diags);
    toks.pop(); // eof
    // chaîne d'inclusion (« In file included from main.c:2 »), de la plus proche à la plus lointaine
    const saveChain = this.chain;
    if (incLoc) {
      this.chain = [{ file: incLoc.file, line: incLoc.line }].concat(saveChain || []);
      if (!(this.chainOf || (this.chainOf = {}))[file]) this.chainOf[file] = this.chain;
      for (const t of toks) t.inc = this.chain;
    }
    const cond = [];
    let i = 0;
    const active = () => cond.every((c) => c.active);
    while (i < toks.length) {
      const t = toks[i];
      if (t.k === 'p' && t.s === '#' && t.bol) {
        let j = i + 1;
        const line = [];
        while (j < toks.length && !toks[j].bol) line.push(toks[j++]);
        this.directive(t, line, cond, out, file, active());
        i = j;
        continue;
      }
      let j = i;
      const run = [];
      while (j < toks.length && !(toks[j].k === 'p' && toks[j].s === '#' && toks[j].bol)) run.push(toks[j++]);
      if (active()) this.expand(run, out);
      i = j;
    }
    if (cond.length) CC.fail(cond[cond.length - 1].loc, '#if / #ifdef / #ifndef sans #endif correspondant.', 'unterminated conditional directive');
    this.chain = saveChain;
    this.depth--;
  }
  directive(hash, line, cond, out, file, isActive) {
    if (!line.length) return;
    const d = line[0].s;
    const loc = line[0];
    const top = cond[cond.length - 1];
    switch (d) {
      case 'ifdef': case 'ifndef': {
        if (!isActive) { cond.push({ active: false, taken: true, parent: false, loc }); return; }
        const nm = line[1];
        if (!nm || nm.k !== 'id') CC.fail(loc, `#${d} doit être suivi d'un nom de macro.`, `no macro name given in #${d} directive`);
        let v = this.macros.has(nm.s);
        if (d === 'ifndef') v = !v;
        cond.push({ active: v, taken: v, parent: true, loc });
        return;
      }
      case 'if': {
        if (!isActive) { cond.push({ active: false, taken: true, parent: false, loc }); return; }
        const v = this.evalIf(line.slice(1), loc);
        cond.push({ active: v, taken: v, parent: true, loc });
        return;
      }
      case 'elif': {
        if (!top) CC.fail(loc, '#elif sans #if.', '#elif without #if');
        if (!top.parent || top.taken) top.active = false;
        else { const v = this.evalIf(line.slice(1), loc); top.active = v; if (v) top.taken = true; }
        return;
      }
      case 'else':
        if (!top) CC.fail(loc, '#else sans #if.', '#else without #if');
        top.active = top.parent && !top.taken; top.taken = true;
        return;
      case 'endif':
        if (!top) CC.fail(loc, '#endif sans #if.', '#endif without #if');
        cond.pop();
        return;
    }
    if (!isActive) return;
    switch (d) {
      case 'include': return this.include(line, out, loc);
      case 'define': return this.doDefine(line, loc);
      case 'undef':
        if (!line[1] || line[1].k !== 'id') CC.fail(loc, '#undef doit être suivi d\'un nom de macro.', 'no macro name given in #undef directive');
        this.macros.delete(line[1].s);
        return;
      case 'error':
        CC.fail(loc, '#error : ' + line.slice(1).map((t) => t.s).join(' '), '#error ' + line.slice(1).map((t) => t.s).join(' '));
        break;
      case 'warning':
        this.diags.push(CC.Diag('warning', loc, '#warning : ' + line.slice(1).map((t) => t.s).join(' '), '#warning'));
        return;
      case 'pragma':
        if (line[1] && line[1].s === 'once') this.once.add(file);
        return;
      case 'line': return;
      default: {
        const sug = CC.suggest(d, ['define', 'include', 'endif', 'ifdef', 'if', 'else', 'ifndef', 'undef', 'line', 'elif', 'elifdef', 'elifndef',
          'error', 'pragma', 'warning', 'include_next', 'ident', 'import', 'assert', 'unassert', 'sccs']); // table de libcpp
        CC.fail(loc, `Directive #${d} inconnue.${sug ? ` Faute de frappe ? Tu voulais sans doute écrire #${sug}.` : ''}`, `invalid preprocessing directive #${d}${sug ? `; did you mean #${sug}?` : ''}`);
      }
    }
  }
  include(line, out, loc) {
    (this.inclLines || (this.inclLines = [])).push({ file: loc.file, line: loc.line });
    let name, angled, nloc = loc;
    if (line[1] && line[1].k === 'str') { name = line[1].s.slice(1, -1); angled = false; nloc = { file: line[1].file, line: line[1].line, col: line[1].col, ecol: line[1].ecol || line[1].col + line[1].s.length }; }
    else if (line[1] && line[1].s === '<') {
      const end = line.findIndex((t, k) => k > 1 && t.s === '>');
      if (end < 0) CC.fail(loc, '#include <…> : il manque le chevron fermant >.', 'missing terminating > character');
      name = line.slice(2, end).map((t) => t.s).join('');
      angled = true;
      nloc = { file: line[1].file, line: line[1].line, col: line[1].col, ecol: line[end].ecol || line[end].col + 1 };
    } else CC.fail(loc, '#include attend un nom de fichier entre <…> (bibliothèque standard) ou entre "…" (ton propre fichier).', '#include expects "FILENAME" or <FILENAME>');
    const mk = this.opts.markers;
    if (!angled && Object.prototype.hasOwnProperty.call(this.files, name)) {
      if (this.once.has(name)) return;
      // gcc -E : repères « # 1 "pile.h" 1 » … « # 3 "main.c" 2 »
      if (mk) out.push({ k: 'mark', kind: 'enter', file: name });
      this.processFile(name, this.files[name], out, loc);
      if (mk) out.push({ k: 'mark', kind: 'leave', file: loc.file, line: loc.line + 1 });
      return;
    }
    if (STD_HEADERS[name]) {
      if (mk) out.push({ k: 'mark', kind: 'sys', name, file: loc.file, line: loc.line + 1 });
      this.addHeader(name, loc);
      return;
    }
    if (UNSUPPORTED[name]) CC.fail(loc, `L'en-tête <${name}> (${UNSUPPORTED[name]}) n'est pas pris en charge par le simulateur : ce n'est pas utilisé dans les TD.`, `${name}: unsupported by the simulator`);
    let hint = '';
    const base = name.replace(/\.h$/, '');
    if (!/\.h$/.test(name) && STD_HEADERS[name + '.h']) hint = ` Il manque l'extension : écris #include <${name}.h>.`;
    else {
      const s = CC.suggest(name, Object.keys(STD_HEADERS));
      if (s) hint = ` Faute de frappe ? Tu voulais sans doute <${s}>.`;
      else if (!angled && /\.h$/.test(name)) hint = ` Le fichier ${name} n'existe pas dans le dossier du projet.`;
      else if (/\.c$/.test(name)) hint = ' On inclut des fichiers d\'en-tête (.h), pas des .c.';
    }
    void base;
    CC.fail(nloc, `Fichier d'en-tête « ${name} » introuvable.${hint}`, `${name}: No such file or directory`, { fatal: true });
  }
  doDefine(line, loc) {
    const nm = line[1];
    if (!nm || nm.k !== 'id') CC.fail(loc, 'Après #define il faut un nom de macro (un identifiant).', 'macro names must be identifiers');
    let fn = false, params = [], variadic = false, k = 2;
    if (line[2] && line[2].s === '(' && !line[2].ws) {
      fn = true; k = 3;
      while (k < line.length && line[k].s !== ')') {
        const t = line[k];
        if (t.s === '...') { variadic = true; params.push('__VA_ARGS__'); }
        else if (t.k === 'id') params.push(t.s);
        else if (t.s !== ',') CC.fail(t, `Paramètre de macro invalide « ${t.s} ».`, `expected parameter name, found "${t.s}"`);
        k++;
      }
      if (k >= line.length) CC.fail(loc, 'Il manque la parenthèse fermante dans les paramètres de la macro.', "missing ')' in macro parameter list");
      k++;
    }
    const body = line.slice(k).map(clone);
    if (body.length) body[0].ws = false;
    const old = this.macros.get(nm.s);
    if (old && !old.builtin) {
      const same = old.body.map((t) => t.s).join(' ') === body.map((t) => t.s).join(' ') && old.fn === fn;
      if (!same) this.diags.push(CC.Diag('warning', loc, `La macro ${nm.s} est redéfinie (sa nouvelle valeur remplace l'ancienne).`, `"${nm.s}" redefined`));
    }
    this.macros.set(nm.s, { name: nm.s, fn, params, variadic, body, loc });
  }
  collectArgs(toks, j, m, inv) {
    let depth = 0;
    const args = [[]];
    let k = j;
    for (; k < toks.length; k++) {
      const t = toks[k];
      if (t.k === 'p' && t.s === '(') { depth++; if (depth === 1) continue; }
      else if (t.k === 'p' && t.s === ')') { depth--; if (depth === 0) break; }
      else if (t.k === 'p' && t.s === ',' && depth === 1 && !(m.variadic && args.length === m.params.length)) { args.push([]); continue; }
      args[args.length - 1].push(t);
    }
    if (k >= toks.length) CC.fail(inv, `Appel de la macro ${m.name} : parenthèse fermante manquante.`, `unterminated argument list invoking macro "${m.name}"`);
    if (m.params.length === 0 && args.length === 1 && args[0].length === 0) args.length = 0;
    if (m.variadic && args.length === m.params.length - 1) args.push([]);
    if (args.length !== m.params.length) {
      CC.fail(inv, `La macro ${m.name} attend ${m.params.length} argument(s) mais en reçoit ${args.length}.`,
        args.length < m.params.length ? `macro "${m.name}" requires ${m.params.length} arguments, but only ${args.length} given`
          : `macro "${m.name}" passed ${args.length} arguments, but takes just ${m.params.length}`);
    }
    return { args, end: k };
  }
  expand(toks, out) {
    let i = 0;
    while (i < toks.length) {
      const t = toks[i];
      if (t.k === 'id') {
        if (t.s === '__LINE__') { out.push(Object.assign(clone(t), { k: 'num', s: String(t.line) })); i++; continue; }
        if (t.s === '__FILE__') { out.push(Object.assign(clone(t), { k: 'str', s: JSON.stringify(t.file), bytes: Array.from(t.file).map((c) => c.charCodeAt(0) & 255) })); i++; continue; }
        const m = this.macros.get(t.s);
        if (m && !(t.hs && t.hs.has(t.s))) {
          if (!m.fn) { toks.splice(i, 1, ...this.subst(m, null, t)); continue; }
          if (i + 1 < toks.length && toks[i + 1].k === 'p' && toks[i + 1].s === '(') {
            const r = this.collectArgs(toks, i + 1, m, t);
            toks.splice(i, r.end - i + 1, ...this.subst(m, r.args, t));
            continue;
          }
        }
      }
      out.push(t); i++;
    }
  }
  subst(m, args, inv) {
    const hs = new Set(inv.hs || []);
    hs.add(m.name);
    const res = [];
    const body = m.body;
    const pidx = (t) => (m.fn && t.k === 'id' ? m.params.indexOf(t.s) : -1);
    for (let k = 0; k < body.length; k++) {
      const b = body[k];
      if (m.fn && b.k === 'p' && b.s === '#' && k + 1 < body.length && pidx(body[k + 1]) >= 0) {
        const a = args[pidx(body[k + 1])];
        let s = '';
        a.forEach((x, q) => { s += (q && x.ws ? ' ' : '') + (x.k === 'str' || x.k === 'chr' ? x.s.replace(/\\/g, '\\\\').replace(/"/g, '\\"') : x.s); });
        res.push(Object.assign(clone(b), { k: 'str', s: '"' + s + '"', bytes: Array.from(s).flatMap((c) => utf8(c.codePointAt(0))), ws: b.ws }));
        k++;
        continue;
      }
      const pi = pidx(b);
      if (pi >= 0) {
        const raw = args[pi] || [];
        const paste = (k + 1 < body.length && body[k + 1].s === '##') || (k > 0 && body[k - 1].s === '##');
        let part;
        if (paste) part = raw.map(clone);
        else { part = []; this.expand(raw.map(clone), part); }
        if (part.length) part[0] = Object.assign(clone(part[0]), { ws: b.ws });
        res.push(...part.map((x) => Object.assign(x, { fromArg: true })));
        if (!part.length && paste) res.push({ k: 'placemarker', s: '', ws: false });
        continue;
      }
      res.push(clone(b));
    }
    for (let k = 0; k < res.length; k++) {
      if (res[k].k === 'p' && res[k].s === '##' && !res[k].fromArg) {
        const a = res[k - 1], c = res[k + 1];
        const text = (a ? a.s : '') + (c ? c.s : '');
        const nt = text ? lex(text, inv.file).filter((x) => x.k !== 'eof') : [];
        if (nt.length > 1) CC.fail(inv, `La concaténation ## de « ${a && a.s} » et « ${c && c.s} » ne donne pas un jeton valide.`, `pasting "${a && a.s}" and "${c && c.s}" does not give a valid preprocessing token`);
        res.splice(k - 1, 3, ...nt);
        k -= 1;
      }
    }
    const out = res.filter((x) => x.k !== 'placemarker');
    for (const r of out) {
      r.line = inv.line; r.col = inv.col; r.ecol = inv.ecol; r.file = inv.file; r.bol = false;
      const h = new Set(r.hs || []);
      for (const x of hs) h.add(x);
      r.hs = h;
      r.mac = r.mac || m.name;
    }
    if (out.length) out[0].ws = inv.ws;
    return out;
  }
  evalIf(line, loc) {
    const t2 = [];
    for (let k = 0; k < line.length; k++) {
      const t = line[k];
      if (t.k === 'id' && t.s === 'defined') {
        let nm = line[k + 1];
        let paren = false;
        if (nm && nm.s === '(') { paren = true; nm = line[k + 2]; }
        if (!nm || nm.k !== 'id') CC.fail(loc, '« defined » doit être suivi d\'un nom de macro.', 'operator "defined" requires an identifier');
        t2.push(Object.assign(clone(t), { k: 'num', s: this.macros.has(nm.s) ? '1' : '0' }));
        k += paren ? 3 : 1;
        continue;
      }
      t2.push(clone(t));
    }
    const ex = [];
    this.expand(t2, ex);
    let p = 0;
    const peek = () => ex[p] || { s: '', k: 'eof' };
    const val = () => {
      const t = ex[p++];
      if (!t) CC.fail(loc, 'Expression #if incomplète.', '#if with no expression');
      if (t.s === '(') { const v = cond(); if (!ex[p] || ex[p].s !== ')') CC.fail(loc, 'Parenthèse manquante dans #if.', "missing ')' in expression"); p++; return v; }
      if (t.s === '!') return val() ? 0 : 1;
      if (t.s === '-') return -val();
      if (t.s === '+') return val();
      if (t.s === '~') return ~val();
      if (t.k === 'num') { const r = parseNumber(t.s, t, this.M); return Number(r.v); }
      if (t.k === 'chr') return t.v;
      if (t.k === 'id') return 0;
      CC.fail(loc, `Jeton inattendu « ${t.s} » dans #if.`, `token "${t.s}" is not valid in preprocessor expressions`);
    };
    const BIN = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
    const bin = (lvl) => {
      if (lvl >= BIN.length) return val();
      let a = bin(lvl + 1);
      while (BIN[lvl].includes(peek().s)) {
        const op = ex[p++].s;
        const b = bin(lvl + 1);
        switch (op) {
          case '||': a = a || b ? 1 : 0; break; case '&&': a = a && b ? 1 : 0; break;
          case '|': a |= b; break; case '^': a ^= b; break; case '&': a &= b; break;
          case '==': a = a === b ? 1 : 0; break; case '!=': a = a !== b ? 1 : 0; break;
          case '<': a = a < b ? 1 : 0; break; case '>': a = a > b ? 1 : 0; break;
          case '<=': a = a <= b ? 1 : 0; break; case '>=': a = a >= b ? 1 : 0; break;
          case '<<': a <<= b; break; case '>>': a >>= b; break;
          case '+': a += b; break; case '-': a -= b; break; case '*': a *= b; break;
          case '/': if (!b) CC.fail(loc, 'Division par zéro dans #if.', 'division by zero in #if'); a = Math.trunc(a / b); break;
          case '%': if (!b) CC.fail(loc, 'Division par zéro dans #if.', 'division by zero in #if'); a %= b; break;
        }
      }
      return a;
    };
    const cond = () => {
      const c = bin(0);
      if (peek().s === '?') { p++; const a = cond(); if (peek().s !== ':') CC.fail(loc, "Il manque ':' dans #if.", "expected ':'"); p++; const b = cond(); return c ? a : b; }
      return c;
    };
    const v = cond();
    if (p < ex.length) CC.fail(loc, `Jeton en trop « ${ex[p].s} » dans #if.`, `missing binary operator before token "${ex[p].s}"`);
    return v !== 0;
  }
}
CC.PP = PP;

})(typeof globalThis !== 'undefined' ? globalThis : this);
