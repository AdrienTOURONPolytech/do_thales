/* Révisions C : moteur « C simulé ».
   core.js : espace de noms CC, modèles de données (LP64 / ILP32 pour -m32),
   types C, affichage des types façon gcc, diagnostics bilingues (français + message gcc). */
(function (G) {
'use strict';
const CC = G.CC = G.CC || {};

/* ---------- Modèles de données ---------- */
CC.MODELS = {
  LP64: { name: 'LP64', long: 8, ptr: 8, ldouble: 16,
          al: { long: 8, llong: 8, ptr: 8, double: 8, ldouble: 16 } },
  ILP32: { name: 'ILP32', long: 4, ptr: 4, ldouble: 12,
          al: { long: 4, llong: 4, ptr: 4, double: 4, ldouble: 4 } }
};

/* ---------- Types ---------- */
// k : 'void' | 'int' | 'float' | 'ptr' | 'array' | 'struct' | 'union' | 'func'
function makeTypes(M) {
  const T = { M };
  const p = (k, name, gname, size, align, x) => Object.assign({ k, name, gname, size, align }, x || {});
  T.void = p('void', 'void', 'void', 1, 1);
  T.bool = p('int', '_Bool', '_Bool', 1, 1, { signed: false, rank: 0, isBool: true });
  T.char = p('int', 'char', 'char', 1, 1, { signed: true, rank: 1, isChar: true });
  T.schar = p('int', 'signed char', 'signed char', 1, 1, { signed: true, rank: 1, isChar: true });
  T.uchar = p('int', 'unsigned char', 'unsigned char', 1, 1, { signed: false, rank: 1, isChar: true });
  T.short = p('int', 'short', 'short int', 2, 2, { signed: true, rank: 2 });
  T.ushort = p('int', 'unsigned short', 'short unsigned int', 2, 2, { signed: false, rank: 2 });
  T.int = p('int', 'int', 'int', 4, 4, { signed: true, rank: 3 });
  T.uint = p('int', 'unsigned int', 'unsigned int', 4, 4, { signed: false, rank: 3 });
  T.long = p('int', 'long', 'long int', M.long, M.al.long, { signed: true, rank: 4 });
  T.ulong = p('int', 'unsigned long', 'long unsigned int', M.long, M.al.long, { signed: false, rank: 4 });
  T.llong = p('int', 'long long', 'long long int', 8, M.al.llong, { signed: true, rank: 5 });
  T.ullong = p('int', 'unsigned long long', 'long long unsigned int', 8, M.al.llong, { signed: false, rank: 5 });
  T.float = p('float', 'float', 'float', 4, 4);
  T.double = p('float', 'double', 'double', 8, M.al.double);
  T.ldouble = p('float', 'long double', 'long double', M.ldouble, M.al.ldouble);
  // size_t vaut « unsigned long » en 64 bits mais « unsigned int » en 32 bits (-m32)
  T.size_t = Object.assign({}, M.long === 8 ? T.ulong : T.uint, { td: 'size_t' });
  T.ssize_t = Object.assign({}, M.long === 8 ? T.long : T.int, { td: 'ssize_t' });
  T.ptrdiff_t = Object.assign({}, M.long === 8 ? T.long : T.int, { td: 'ptrdiff_t' });
  T.unsignedOf = (t) => (t.rank === 5 ? T.ullong : t.rank === 4 ? T.ulong : T.uint);
  T.ptr = (to) => ({ k: 'ptr', to, size: M.ptr, align: M.al.ptr });
  T.array = (of, n, vla) => ({ k: 'array', of, n, vla: vla || null,
    size: (n == null || vla) ? 0 : of.size * n, align: of.align });
  T.func = (ret, params, variadic, proto) => ({ k: 'func', ret, params: params || [], variadic: !!variadic,
    proto: proto !== false, size: 1, align: 1 });
  T.FILE = { k: 'struct', tag: '_IO_FILE', td: 'FILE', fields: [], size: 216, align: 8, complete: true, opaque: true };
  T.charp = T.ptr(T.char);
  T.voidp = T.ptr(T.void);
  T.cvoidp = T.ptr(Object.assign({}, T.void, { cnst: true }));
  T.ccharp = T.ptr(Object.assign({}, T.char, { cnst: true }));
  return T;
}
CC.makeTypes = makeTypes;

const isInt = (t) => t.k === 'int';
const isFlt = (t) => t.k === 'float';
const isArith = (t) => t.k === 'int' || t.k === 'float';
const isPtr = (t) => t.k === 'ptr';
const isScalar = (t) => t.k === 'int' || t.k === 'float' || t.k === 'ptr';
const isAgg = (t) => t.k === 'struct' || t.k === 'union';
const isVoid = (t) => t.k === 'void';
const isFuncPtr = (t) => t.k === 'ptr' && t.to.k === 'func';
CC.ty = { isInt, isFlt, isArith, isPtr, isScalar, isAgg, isVoid, isFuncPtr };

/* Variante d'un type (const, nom de typedef…). Pour struct/union on garde un lien vers l'original
   (prototype JS) afin qu'une structure complétée plus tard soit vue partout. */
CC.derive = (t, props) => ((t.k === 'struct' || t.k === 'union')
  ? Object.assign(Object.create(t), props) : Object.assign({}, t, props));
CC.unqual = (t) => ((t.cnst || t.vol) ? CC.derive(t, { cnst: false, vol: false }) : t);
CC.qual = (t, cnst) => (cnst && !t.cnst ? CC.derive(t, { cnst: true }) : t);
CC.base = (t) => { while (t && Object.getPrototypeOf(t) !== Object.prototype && Object.getPrototypeOf(t)) t = Object.getPrototypeOf(t); return t; };

/* Compatibilité de types (simplifiée, ignore les qualificatifs de premier niveau). */
function same(a, b, deep) {
  if (a === b) return true;
  if (a.k !== b.k) return false;
  switch (a.k) {
    case 'void': return true;
    case 'int': return a.size === b.size && a.signed === b.signed && !!a.isChar === !!b.isChar &&
      !!a.isBool === !!b.isBool && (a.name === b.name || a.rank === b.rank && a.rank !== 1);
    case 'float': return a.name === b.name;
    case 'ptr': return same(a.to, b.to, true) && (!deep || true);
    case 'array': return same(a.of, b.of, true) && (a.n == null || b.n == null || a.n === b.n);
    case 'struct': case 'union': return a.id === b.id || (a.tag && a.tag === b.tag && a.size === b.size && a.opaque === b.opaque);
    case 'func':
      if (!same(a.ret, b.ret, true)) return false;
      if (!a.proto || !b.proto) return true;
      if (a.params.length !== b.params.length || a.variadic !== b.variadic) return false;
      for (let i = 0; i < a.params.length; i++) if (!same(CC.unqual(a.params[i].type), CC.unqual(b.params[i].type), true)) return false;
      return true;
  }
  return false;
}
CC.sameType = same;

/* Affichage d'un type comme gcc (« int * », « char[10] », « int (*)[8] »). */
function baseName(t, gccStyle) {
  if (t.td && !gccStyle) return t.td;
  if (t.td && gccStyle && (t.td === 'size_t' || t.td === 'FILE')) return t.td;
  switch (t.k) {
    case 'void': return 'void';
    case 'int': return t.enumTag ? 'enum ' + t.enumTag : (gccStyle ? t.gname : t.name);
    case 'float': return t.name;
    case 'struct': return t.td && !t.tag ? t.td : 'struct ' + (t.tag || '<anonyme>');
    case 'union': return t.td && !t.tag ? t.td : 'union ' + (t.tag || '<anonyme>');
  }
  return '?';
}
function tstr(t, inner, gccStyle) {
  inner = inner || '';
  if (!t) return '?';
  if (t.td && !gccStyle && t.k !== 'ptr' && t.k !== 'array' && t.k !== 'func') {
    const b = (t.cnst ? 'const ' : '') + t.td;
    return inner ? b + ' ' + inner : b;
  }
  switch (t.k) {
    case 'ptr': {
      let s = '*' + (t.cnst ? 'const' + (inner ? ' ' : '') : '') + inner;
      if (t.to.k === 'array' || t.to.k === 'func') s = '(' + s + ')';
      return tstr(t.to, s, gccStyle);
    }
    case 'array': return tstr(t.of, inner + '[' + (t.vla ? '*' : (t.n == null ? '' : t.n)) + ']', gccStyle);
    case 'func': {
      const ps = !t.proto ? '' : (t.params.length === 0 && !t.variadic) ? 'void'
        : t.params.map((p) => tstr(p.type, '', gccStyle)).join(', ') + (t.variadic ? ', ...' : '');
      return tstr(t.ret, inner + '(' + ps + ')', gccStyle);
    }
    default: {
      const b = (t.cnst ? 'const ' : '') + baseName(t, gccStyle);
      if (!inner) return b;
      // gcc écrit « double(int) » pour un type fonction, mais « int (*)(int) » pour un pointeur de fonction
      return b + (gccStyle && inner[0] === '(' && inner[1] !== '*' ? '' : ' ') + inner;
    }
  }
}
CC.typeStr = (t) => tstr(t, '', false).replace(/\s+\[/g, '[').replace(/\* \)/g, '*)');
CC.gccType = (t) => tstr(t, '', true).replace(/\s+\[/g, '[').replace(/\* \)/g, '*)');

/* ---------- Diagnostics ---------- */
// sev : 'error' | 'warning' | 'note' ; fr : message français ; gcc : message gcc (anglais)
CC.Diag = function (sev, loc, fr, gcc, extra) {
  const d = { sev, file: (loc && loc.file) || 'main.c', line: (loc && loc.line) || 0, col: (loc && loc.col) || 0, fr, gcc: gcc || '' };
  if (loc && loc.ecol) d.ecol = loc.ecol;
  if (loc && loc.rcol) d.rcol = loc.rcol;
  if (extra) Object.assign(d, extra);
  return d;
};
class CompileError extends Error {
  constructor(diag) { super(diag.fr); this.diag = diag; }
}
CC.CompileError = CompileError;
CC.fail = (loc, fr, gcc, extra) => { throw new CompileError(CC.Diag('error', loc, fr, gcc, extra)); };

/* Distance d'édition pour les suggestions « vouliez-vous dire … ? » */
CC.lev = function (a, b) {
  if (Math.abs(a.length - b.length) > 3) return 99;
  const m = a.length, n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], prev[j - 2 + 0] !== undefined ? prev[j - 2] + 1 : 99);
    }
    prev = cur;
  }
  return prev[n];
};
CC.suggest = function (name, candidates) {
  let best = null, bd = 99;
  for (const c of candidates) {
    if (c === name) continue;
    const d = CC.lev(name.toLowerCase(), c.toLowerCase());
    const lim = name.length <= 3 ? 1 : name.length <= 6 ? 2 : 3;
    if (d <= lim && d < bd) { bd = d; best = c; }
  }
  return best;
};

/* Entiers : représentation canonique = Number si sûr (|v| < 2^53), sinon BigInt */
const SAFE = 9007199254740991n;
CC.canon = (b) => (b >= -SAFE && b <= SAFE ? Number(b) : b);
CC.big = (v) => (typeof v === 'bigint' ? v : BigInt(Math.trunc(v)));
CC.normInt = function (v, t) {
  if (t.isBool) return (typeof v === 'bigint' ? v !== 0n : v !== 0) ? 1 : 0;
  if (typeof v === 'number' && t.size <= 4) {
    if (t.size === 4) return t.signed ? v | 0 : v >>> 0;
    if (t.size === 2) return t.signed ? (v << 16) >> 16 : v & 0xffff;
    return t.signed ? (v << 24) >> 24 : v & 0xff;
  }
  const bits = t.size * 8;
  const b = t.signed ? BigInt.asIntN(bits, CC.big(v)) : BigInt.asUintN(bits, CC.big(v));
  return CC.canon(b);
};
CC.alignUp = (n, a) => Math.ceil(n / a) * a;
CC.hex = (n, w) => '0x' + (typeof n === 'bigint' ? n.toString(16) : Math.floor(n).toString(16)).padStart(w || 0, '0');

})(typeof globalThis !== 'undefined' ? globalThis : this);
