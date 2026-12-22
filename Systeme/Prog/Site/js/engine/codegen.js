/* Révisions Prog Système : moteur « C simulé ».
   codegen.js : transforme l'arbre syntaxique de chaque fonction en une liste d'opérations
   (fermetures JavaScript) que l'on peut interrompre et reprendre, place les variables locales sur la pile
   comme gcc 13 -O0 (x86-64, -fstack-protector-strong, vérifié sur de vrais binaires)
   et exécute le programme pas à pas en s'appuyant sur runtime.js. */
(function (G) {
'use strict';
const CC = G.CC;
const { isInt, isFlt, isPtr, isAgg, isVoid } = CC.ty;
const P = CC.P, NULLP = CC.NULLP, Trap = CC.Trap;
const { LIVE, OUTSCOPE } = CC.OBJ;
const K = CC.LDK;
// ce que renvoie une opération : rien (suivante), un numéro (saut) ou l'un de ces codes
const OP_RET = -1, OP_CALL = -2, OP_BLOCK = -3, OP_SYS = -4;
CC.OPS = { OP_RET, OP_CALL, OP_BLOCK, OP_SYS };
const I32MIN = -2147483648, I32MAX = 2147483647;
const TWO63 = 9223372036854775808;
const B63 = 1n << 63n;
const canon = CC.canon;
const CMP = new Set(['<', '>', '<=', '>=', '==', '!=']);
const ID = (v) => v;

/* ---------- entiers 64 bits (valeurs canoniques : number si sûr, sinon BigInt) ---------- */
const big = (v) => (typeof v === 'bigint' ? v : BigInt(v));
let OVF = false; // dépassement signé détecté par la dernière opération 64 bits
function w64s(v) {
  if (typeof v === 'number') { if (Number.isSafeInteger(v)) return v || 0; v = BigInt(Math.trunc(v) || 0); }
  return canon(BigInt.asIntN(64, v));
}
function w64u(v) {
  if (typeof v === 'number') { if (v >= 0 && Number.isSafeInteger(v)) return v || 0; v = BigInt(Math.trunc(v) || 0); }
  return canon(BigInt.asUintN(64, v));
}
function chk64s(r) { const w = BigInt.asIntN(64, r); if (w !== r) OVF = true; return canon(w); }
const I64 = {
  add(a, b, s) {
    if (typeof a === 'number' && typeof b === 'number') { const r = a + b; if (Number.isSafeInteger(r) && (s || r >= 0)) return r; }
    const r = big(a) + big(b); return s ? chk64s(r) : canon(BigInt.asUintN(64, r));
  },
  sub(a, b, s) {
    if (typeof a === 'number' && typeof b === 'number') { const r = a - b; if (Number.isSafeInteger(r) && (s || r >= 0)) return r; }
    const r = big(a) - big(b); return s ? chk64s(r) : canon(BigInt.asUintN(64, r));
  },
  mul(a, b, s) {
    if (typeof a === 'number' && typeof b === 'number') { const r = a * b; if (Number.isSafeInteger(r) && (s || r >= 0)) return r || 0; }
    const r = big(a) * big(b); return s ? chk64s(r) : canon(BigInt.asUintN(64, r));
  },
  // null : division qui fait planter le processeur (LONG_MIN / -1)
  div(a, b, s) {
    if (typeof a === 'number' && typeof b === 'number') return Math.trunc(a / b) || 0;
    const A = big(a), B = big(b);
    if (s && B === -1n && A === -B63) return null;
    return canon(A / B);
  },
  mod(a, b, s) {
    if (typeof a === 'number' && typeof b === 'number') return (a % b) || 0;
    const A = big(a), B = big(b);
    if (s && B === -1n && A === -B63) return null;
    return canon(A % B);
  },
  shl(a, n, s) { const r = big(a) << BigInt(n); return canon(s ? BigInt.asIntN(64, r) : BigInt.asUintN(64, r)); },
  shr(a, n) {
    if (typeof a === 'number' && (a | 0) === a) return a >> Math.min(n, 31);
    return canon(big(a) >> BigInt(n));
  },
  and(a, b, s) { if (typeof a === 'number' && typeof b === 'number' && (a | 0) === a && (b | 0) === b) return a & b; const r = big(a) & big(b); return canon(s ? BigInt.asIntN(64, r) : BigInt.asUintN(64, r)); },
  or(a, b, s) { if (typeof a === 'number' && typeof b === 'number' && (a | 0) === a && (b | 0) === b) return a | b; const r = big(a) | big(b); return canon(s ? BigInt.asIntN(64, r) : BigInt.asUintN(64, r)); },
  xor(a, b, s) { if (typeof a === 'number' && typeof b === 'number' && (a | 0) === a && (b | 0) === b) return a ^ b; const r = big(a) ^ big(b); return canon(s ? BigInt.asIntN(64, r) : BigInt.asUintN(64, r)); },
  neg(a, s) {
    if (s) { if (typeof a === 'number') return -a || 0; return chk64s(-a); }
    if (a === 0) return 0;
    return canon(BigInt.asUintN(64, -big(a)));
  },
  not(a, s) {
    if (s) { if (typeof a === 'number' && (a | 0) === a) return ~a; return canon(BigInt.asIntN(64, ~big(a))); }
    return canon(BigInt.asUintN(64, ~big(a)));
  }
};
CC.I64 = I64;

/* conversion d'un entier quelconque (number entier, ou BigInt) vers le type entier t */
function narrowFn(t) {
  if (t.isBool) return (v) => (v !== 0 && v !== 0n ? 1 : 0);
  switch (t.size) {
    case 1: return t.signed ? (v) => (typeof v === 'number' ? (v << 24) >> 24 : Number(BigInt.asIntN(8, v)))
      : (v) => (typeof v === 'number' ? v & 255 : Number(BigInt.asUintN(8, v)));
    case 2: return t.signed ? (v) => (typeof v === 'number' ? (v << 16) >> 16 : Number(BigInt.asIntN(16, v)))
      : (v) => (typeof v === 'number' ? v & 65535 : Number(BigInt.asUintN(16, v)));
    case 4: return t.signed ? (v) => (typeof v === 'number' ? v | 0 : Number(BigInt.asIntN(32, v)))
      : (v) => (typeof v === 'number' ? v >>> 0 : Number(BigInt.asUintN(32, v)));
    default: return t.signed ? w64s : w64u;
  }
}
CC.narrowFn = narrowFn;

/* réel → entier comme le processeur (cvttsd2si) : hors limites ou NaN → « entier indéfini » */
function f2iFn(t) {
  if (t.isBool) return (x) => (x !== 0 ? 1 : 0);
  if (t.size === 8) {
    if (t.signed) {
      return (x) => {
        if (!(x >= -TWO63 && x < TWO63)) return canon(-B63);
        const q = Math.trunc(x);
        return Number.isSafeInteger(q) ? (q || 0) : canon(BigInt(q));
      };
    }
    // unsigned long : séquence produite par gcc (comparaison à 2^63)
    return (x) => {
      if (x !== x) return canon(B63);
      if (x < TWO63) {
        if (x < -TWO63) return canon(B63);
        const q = Math.trunc(x);
        if (q >= 0) return Number.isSafeInteger(q) ? (q || 0) : canon(BigInt(q));
        return canon(BigInt.asUintN(64, BigInt(q)));
      }
      const y = x - TWO63;
      if (y < TWO63) return canon(BigInt(y) + B63);
      return 0;
    };
  }
  if (t.size === 4 && !t.signed) return (x) => (x >= -TWO63 && x < TWO63 ? Math.trunc(x) >>> 0 : 0);
  const nar = narrowFn(t);
  return (x) => nar(x > -2147483649 && x < 2147483648 ? x | 0 : I32MIN);
}
CC.f2iFn = f2iFn;

/* ---------- valeurs de structures (instantanés) ---------- */
function snapDV(s) { return s.dv || (s.dv = new DataView(s.u8.buffer, s.u8.byteOffset, s.u8.byteLength)); }
function snapLoad(s, off, k, n) {
  const dv = snapDV(s);
  switch (k) {
    case K.i8: return dv.getInt8(off);
    case K.u8: case K.bool: return dv.getUint8(off);
    case K.i16: return dv.getInt16(off, true);
    case K.u16: return dv.getUint16(off, true);
    case K.i32: return dv.getInt32(off, true);
    case K.u32: return dv.getUint32(off, true);
    case K.i64: return canon(dv.getBigInt64(off, true));
    case K.u64: return canon(dv.getBigUint64(off, true));
    case K.f32: return dv.getFloat32(off, true);
    case K.f64: case K.f80: return dv.getFloat64(off, true);
    case K.ptr: {
      const v = n === 8 ? dv.getInt32(off + 4, true) * 4294967296 + dv.getUint32(off, true) : dv.getUint32(off, true);
      const q = s.prov ? s.prov.get(off) : undefined;
      return q !== undefined && q.a === v ? q : (v === 0 ? NULLP : P(v, null));
    }
  }
  return 0;
}
function subSnap(s, off, size) {
  const r = { snap: true, size, u8: s.u8.slice(off, off + size), init: s.init.slice(off, off + size), prov: null };
  if (s.prov) for (const [j, q] of s.prov) if (j >= off && j < off + size) (r.prov || (r.prov = new Map())).set(j - off, q);
  return r;
}
function emptySnap(size) { return { snap: true, size, u8: new Uint8Array(size), init: new Uint8Array(size), prov: null }; }

/* ---------- générateur ---------- */
class Gen {
  // rt : Runtime ; prog : programme lié (cc.js) ; ld : résultat du chargement (adresses de cette exécution)
  constructor(rt, prog, ld) {
    this.rt = rt; this.prog = prog; this.ld = ld;
    this.M = rt.M; this.T = rt.T; this.ps = this.M.ptr;
    this.fn = null;
    this.curLoc = null;
    const LP64 = this.ps === 8;
    this.ptrFromInt = LP64
      ? (v) => {
        let a;
        if (typeof v === 'bigint') a = Number(BigInt.asIntN(64, v));
        else a = Number.isSafeInteger(v) ? v : Number(BigInt.asIntN(64, BigInt(Math.trunc(v) || 0)));
        return a === 0 ? NULLP : P(a, null);
      }
      : (v) => {
        const a = typeof v === 'bigint' ? Number(BigInt.asUintN(32, v)) : (v >>> 0);
        return a === 0 ? NULLP : P(a, null);
      };
    this.ptrAdd = LP64 ? (p, off) => P(p.a + off, p.o) : (p, off) => P((p.a + off) >>> 0, p.o);
  }

  /* ---------- outils ---------- */
  site(n, loc) {
    if (n._site) return n._site;
    const s = { id: ++this.prog.siteCount, loc: loc || n.loc || this.curLoc || (this.fn && this.fn.loc) || { file: '?', line: 0, col: 0 }, fn: this.fn ? this.fn.name : null };
    n._site = s;
    return s;
  }
  site2(n, key, loc) {
    const m = n._sites || (n._sites = {});
    if (m[key]) return m[key];
    return (m[key] = { id: ++this.prog.siteCount, loc: loc || n.loc || this.curLoc, fn: this.fn ? this.fn.name : null });
  }
  internal(n, msg) {
    const e = new Error('Simulateur : ' + msg);
    e.internal = true;
    e.loc = (n && n.loc) || this.curLoc;
    return e;
  }
  isLv(e) { return CC.Parser.prototype.isLvalue(e); }
  slotIdx(s, n) {
    const i = this.fn.slotOf.get(s);
    if (i === undefined) throw this.internal(n, `variable « ${s.name} » sans place sur la pile`);
    return i;
  }
  ovf(site, op, a, b, t) { this.rt.ub(site, 'overflow', { op, a: String(a), b: b == null ? null : String(b), type: CC.typeStr(t) }); }
  fpe(site, why) { throw new Trap('fpe', { site, why, stack: this.rt.callStack(site) }); }
  shiftUB(site, n, w) { this.rt.ub(site, 'shift', { count: n, width: w }); }

  // valeur JS quelconque réinterprétée dans le type t (appels sans prototype, retour manquant…)
  rawFn(t) {
    if (isAgg(t)) return (v) => (v && v.snap ? v : emptySnap(t.size));
    if (isPtr(t)) return (v) => (v !== null && typeof v === 'object' && !v.snap ? v : this.ptrFromInt(typeof v === 'number' ? (Math.trunc(v) || 0) : typeof v === 'bigint' ? v : 0));
    if (isFlt(t)) return (v) => (typeof v === 'number' ? v : typeof v === 'bigint' ? Number(v) : 0);
    if (isVoid(t)) return () => undefined;
    const nar = narrowFn(t);
    return (v) => {
      if (typeof v === 'number') return nar(Number.isInteger(v) ? v : (Math.trunc(v) || 0));
      if (typeof v === 'bigint') return nar(v);
      if (v && typeof v === 'object' && !v.snap) return nar(v.a);
      return 0;
    };
  }
  coerceFn(t) {
    const raw = this.rawFn(t);
    if (isPtr(t)) return (v) => (v !== null && typeof v === 'object' && !v.snap ? v : raw(v));
    if (isFlt(t)) return t.name === 'float' ? (v) => (typeof v === 'number' ? Math.fround(v) : raw(v)) : (v) => (typeof v === 'number' ? v : raw(v));
    if (isInt(t)) {
      if (t.size === 8) return (v) => (typeof v === 'number' || typeof v === 'bigint' ? v : raw(v));
      return (v) => (typeof v === 'number' ? v : raw(v));
    }
    return raw;
  }

  /* ---------- tailles (y compris tableaux à taille variable) ---------- */
  dynSize(t) {
    if (!t.vm) { const s = t.size; return () => s; }
    if (t.k === 'array') {
      const inner = this.dynSize(t.of);
      if (t.vla && t.vla.id != null) { const id = t.vla.id; return (F) => { const n = F.vlaN ? F.vlaN[id] : undefined; return (n === undefined ? 0 : n) * inner(F); }; }
      const n = t.n || 0;
      return (F) => n * inner(F);
    }
    const s = t.size;
    return () => s;
  }
  elemSize(t) {
    if (isVoid(t) || t.k === 'func') return 1;
    if (t.vm) return this.dynSize(t);
    return t.size || 0;
  }
  vlaDims(t) {
    const out = [];
    for (let ty = t; ty;) {
      if (ty.k === 'array') {
        if (ty.vla && ty.vla.e) {
          const id = ty.vla.id, ef = this.cx(ty.vla.e);
          out.push((F) => { const v = Number(ef(F)); (F.vlaN || (F.vlaN = {}))[id] = v; });
        }
        ty = ty.of;
      } else if (ty.k === 'ptr') ty = ty.to;
      else break;
    }
    return out;
  }

  /* ---------- disposition du cadre de pile (comme gcc 13 -O0 -fstack-protector-strong) ---------- */
  argClass(t) {
    if (isInt(t) || isPtr(t)) return { g: 1, x: 0 };
    if (isFlt(t)) return t.name === 'long double' ? null : { g: 0, x: 1 };
    if (isAgg(t)) {
      if (t.size > 16 || t.size === 0) return null;
      const n = Math.ceil(t.size / 8);
      const cls = new Array(n).fill(0); // 0 aucune, 1 SSE, 2 INTEGER, 3 x87
      const leaf = (ty, off) => {
        if (ty.k === 'array') { for (let i = 0; i < (ty.n || 0); i++) leaf(ty.of, off + i * ty.of.size); return; }
        if (isAgg(ty)) { for (const fl of ty.fields) leaf(fl.type, off + fl.offset); return; }
        const k = Math.floor(off / 8);
        if (k >= n) return;
        if (isFlt(ty) && ty.name === 'long double') { cls[k] = 3; return; }
        cls[k] = Math.max(cls[k], isFlt(ty) ? 1 : 2);
      };
      leaf(t, 0);
      if (cls.includes(3)) return null;
      let g = 0, x = 0;
      for (const c of cls) { if (c === 2) g++; else x++; }
      return { g, x };
    }
    return { g: 1, x: 0 };
  }
  classifyParams(f) {
    const LP64 = this.ps === 8;
    const list = [];
    let memOff = 0, gpr = 0, xmm = 0;
    const ret = f.type.ret;
    const hiddenRet = LP64 && isAgg(ret) && ret.size > 16;
    if (hiddenRet) gpr = 1;
    for (const s of f.params) {
      const t = s.type;
      let reg = false;
      if (LP64) {
        const c = this.argClass(t);
        if (c && gpr + c.g <= 6 && xmm + c.x <= 8) { reg = true; gpr += c.g; xmm += c.x; }
      }
      if (reg) list.push({ s, reg: true });
      else {
        const a = LP64 ? (t.align >= 16 ? 16 : 8) : 4;
        memOff = CC.alignUp(memOff, a);
        list.push({ s, reg: false, memOff });
        memOff += CC.alignUp(Math.max(t.size, 1), LP64 ? 8 : 4);
      }
    }
    return { list, hiddenRet, argArea: memOff ? CC.alignUp(memOff, 16) : 0 };
  }
  /* Règles observées sur gcc 13 (Ubuntu, -O0, -fstack-protector-strong par défaut) :
     - une variable jamais mentionnée n'a pas de place ;
     - canari juste sous l'ancien rbp si une variable locale est un tableau, contient un tableau,
       ou a son adresse prise (ou s'il y a un tableau à taille variable) ;
     - ordre : tableaux de char, puis autres tableaux / structures avec tableau, puis le reste ;
       dans chaque groupe : taille décroissante, alignement croissant, la dernière déclarée d'abord ;
     - deux variables « en mémoire » (adresse prise, tableau, structure) de blocs disjoints
       peuvent partager la même place ; les scalaires ordinaires ne partagent jamais ;
     - les paramètres sont rangés ensuite (sous un multiple de 16), dans l'ordre. */
  layout(f) {
    const ps = this.ps, LP64 = ps === 8;
    const isMem = (s) => !!(s.addrTaken || s.type.k === 'array' || isAgg(s.type) || s.type.vol);
    const isVLA = (s) => s.type.k === 'array' && !!s.type.vm;
    const first = new Map(), scopeEnd = new Map(), scopeSyms = new Map();
    const loops = [];
    const scopes = [f.body];
    let pos = 0;
    const regSym = (s) => { const sc = scopes[scopes.length - 1]; let a = scopeSyms.get(sc); if (!a) scopeSyms.set(sc, a = []); if (!a.includes(s)) a.push(s); };
    const mention = (s) => { if (s && s.kind === 'local' && !first.has(s)) first.set(s, pos); };
    const endScope = (node) => { pos++; for (const s of scopeSyms.get(node) || []) scopeEnd.set(s, pos); };
    const walkInit = (list) => { if (list) for (const it of list) if (it.expr) walkE(it.expr); };
    const walkType = (t) => { for (let ty = t; ty;) { if (ty.k === 'array') { if (ty.vla && ty.vla.e) walkE(ty.vla.e); ty = ty.of; } else if (ty.k === 'ptr') ty = ty.to; else break; } };
    const walkE = (e) => {
      if (!e || typeof e !== 'object') return;
      switch (e.op) {
        case 'var': mention(e.sym); return;
        case 'num': case 'str': return;
        case 'cmplit': regSym(e.sym); walkInit(e.init); mention(e.sym); return;
        case 'call': walkE(e.fn); for (const a of e.args) walkE(a); return;
        case 'vlasize': if (e.e) walkE(e.e); else walkType(e.t); return;
      }
      if (e.l) walkE(e.l);
      if (e.r) walkE(e.r);
      if (e.e) walkE(e.e);
      if (e.c) walkE(e.c);
      if (e.a) walkE(e.a);
      if (e.b) walkE(e.b);
      if (e.p) walkE(e.p);
      if (e.i) walkE(e.i);
    };
    const walkS = (s) => {
      if (!s) return;
      switch (s.op) {
        case 'block': {
          const own = !s.noScope && s !== f.body;
          if (own) scopes.push(s);
          for (const it of s.items) walkS(it);
          if (own) { endScope(s); scopes.pop(); }
          return;
        }
        case 'decl':
          pos++; regSym(s.sym);
          if (isVLA(s.sym)) { walkType(s.sym.type); mention(s.sym); return; }
          if (s.init) { walkInit(s.init); mention(s.sym); }
          return;
        case 'expr': pos++; walkE(s.e); return;
        case 'if': pos++; walkE(s.c); walkS(s.then); walkS(s.els); return;
        case 'while': { const L = { start: ++pos }; walkE(s.c); walkS(s.body); L.end = ++pos; loops.push(L); return; }
        case 'do': { const L = { start: ++pos }; walkS(s.body); walkE(s.c); L.end = ++pos; loops.push(L); return; }
        case 'for': {
          scopes.push(s); pos++;
          walkS(s.init);
          const L = { start: ++pos };
          walkE(s.c); walkS(s.body); walkE(s.step);
          L.end = ++pos; loops.push(L);
          endScope(s); scopes.pop();
          return;
        }
        case 'switch': pos++; walkE(s.e); walkS(s.body); return;
        case 'case': case 'default': case 'label': walkS(s.body); return;
        case 'return': pos++; walkE(s.e); return;
        default: pos++;
      }
    };
    walkS(f.body);
    const END = ++pos;
    const locals = f.locals.filter((s) => !isVLA(s) && (first.has(s) || s.refs > 0 || s.set || s.addrTaken || s.anon));
    const rng = new Map();
    for (const s of locals) {
      if (isMem(s)) rng.set(s, { a: first.has(s) ? first.get(s) : 0, b: scopeEnd.has(s) ? scopeEnd.get(s) : END });
      else rng.set(s, { a: 0, b: END });
    }
    // une variable vivante à la fin d'une boucle l'est pendant toute la boucle
    loops.sort((x, y) => (x.end - x.start) - (y.end - y.start));
    for (const L of loops) for (const r of rng.values()) if (r.a > L.start && r.a < L.end && r.b > L.end) r.a = L.start;
    // canari (-fstack-protector-strong)
    const hasArr = (t) => t.k === 'array' || (isAgg(t) && t.fields.some((fl) => hasArr(fl.type)));
    let canary = f.locals.some((s) => isVLA(s));
    for (const s of locals) if (s.type.k === 'array' || s.addrTaken || (isAgg(s.type) && hasArr(s.type))) canary = true;
    // groupes de protection
    const classify = (t) => {
      if (t.k === 'array') return (t.of.isChar && !t.of.isBool) ? ((t.size < 8 ? 1 : 2) | 4) : 4;
      if (isAgg(t)) { let r = 8; for (const fl of t.fields) r |= classify(fl.type); return r; }
      return 0;
    };
    const phaseOf = (s) => { const b = classify(s.type); if ((b & 3) && !(b & 8)) return 1; if (b & 4) return 2; return 0; };
    const alignOf = (s) => { const t = s.type; let a = t.align || 1; if (LP64 && (t.k === 'array' || isAgg(t)) && t.size >= 16 && a < 16) a = 16; return a; };
    const V = locals.map((s) => ({ s, size: Math.max(s.type.size, 1), align: alignOf(s), phase: phaseOf(s), r: rng.get(s), rep: null, off: 0, members: null }));
    V.sort((x, y) => (y.size - x.size) || (x.align - y.align) || (y.s.uid - x.s.uid));
    const conflict = (x, y) => x.phase !== y.phase || (x.r.a < y.r.b && y.r.a < x.r.b);
    for (let i = 0; i < V.length; i++) {
      const x = V[i];
      if (x.rep) continue;
      x.members = [x];
      for (let j = i + 1; j < V.length; j++) {
        const y = V[j];
        if (y.rep) continue;
        if (x.members.some((m) => conflict(m, y))) continue;
        y.rep = x; x.members.push(y);
        if (y.align > x.align) x.align = y.align;
      }
    }
    let cur = canary ? -ps : 0;
    const passes = V.some((x) => x.phase > 0) ? [1, 2, 0] : [0];
    for (const ph of passes) {
      for (const x of V) {
        if (x.rep || x.phase !== ph) continue;
        cur = Math.floor((cur - x.size) / x.align) * x.align;
        for (const m of x.members) m.off = cur;
      }
    }
    const byVar = new Map(V.map((x) => [x.s, x]));
    // paramètres
    const slots = [], slotOf = new Map();
    const pinfo = this.classifyParams(f);
    if (LP64) {
      cur = Math.floor(cur / 16) * 16;
      if (pinfo.hiddenRet) { cur -= 8; slots.push({ name: '(adresse du résultat)', type: this.T.voidp, off: cur, size: 8, param: true, hidden: true }); }
      for (const p of pinfo.list) {
        const s = p.s, t = s.type;
        slotOf.set(s, slots.length);
        if (p.reg) {
          const sz = isAgg(t) ? CC.alignUp(t.size, 8) : Math.max(t.size, 4);
          const a = isAgg(t) ? 8 : Math.max(t.align, 4);
          cur = Math.floor((cur - sz) / a) * a;
          slots.push({ name: s.name, type: t, off: cur, size: t.size, param: true });
        } else slots.push({ name: s.name, type: t, off: 2 * ps + p.memOff, size: t.size, param: true });
      }
    } else {
      for (const p of pinfo.list) { slotOf.set(p.s, slots.length); slots.push({ name: p.s.name, type: p.s.type, off: 2 * ps + p.memOff, size: p.s.type.size, param: true }); }
    }
    // variables locales (dans l'ordre de déclaration)
    for (const s of f.locals) {
      if (isVLA(s)) { slotOf.set(s, slots.length); slots.push({ name: s.name, type: s.type, off: 0, size: 0, vla: true }); continue; }
      const x = byVar.get(s);
      if (!x) continue;
      slotOf.set(s, slots.length);
      slots.push({ name: s.anon ? '(littéral composé)' : s.name, type: s.type, off: x.off, size: s.type.size, anon: !!s.anon, line: s.tok ? s.tok.line : 0 });
    }
    return { slots, slotOf, frameSize: CC.alignUp(-cur, 16), argArea: pinfo.argArea, canary, scopeSyms };
  }

  /* ---------- fonctions : une liste d'opérations ----------
     Chaque fonction C devient une liste d'opérations (fermetures) exécutées une par une par
     rt.exec : l'état complet d'un processus est donc explicite (cadres, compteur ordinal,
     temporaires). On peut le mettre en pause n'importe où, le réveiller et le dupliquer (fork). */
  compileAll() {
    this.rt.codes = new Map();
    for (const rec of this.ld.recs) this.rt.codes.set(rec, this.compileFunction(rec.f));
  }
  compileFunction(f) {
    const prev = this.fn;
    const fn = this.fn = { name: f.name, f, loc: f.loc, slotOf: null, scopeSyms: null, lay: null, tu: f.tu,
      code: [], nt: 0, scopes: [], labels: new Map(), brk: [], cont: [], live: [], swcase: new Map(), gotos: [] };
    try {
      const lay = this.layout(f);
      fn.lay = lay; fn.slotOf = lay.slotOf; fn.scopeSyms = lay.scopeSyms;
      const C = {
        name: f.name, file: f.tu, line: f.line, f,
        frameSize: lay.frameSize, argArea: lay.argArea, slots: lay.slots, canary: lay.canary,
        ptypes: f.type.params.map((p) => p.type), nparams: f.params.length,
        hasVLA: !!f.hasVLA, ret: f.type.ret,
        pstore: null, vlaParams: null, code: fn.code, entrySite: null, exitSite: null
      };
      this.curLoc = f.loc;
      C.entrySite = this.site2(f, 'entry', f.loc);
      C.exitSite = this.site2(f, 'exit', { file: f.tu, line: f.endLine || f.line, col: 1 });
      C.pstore = f.params.map((s) => this.paramStore(s));
      const vp = [];
      for (const s of f.params) if (s.type.vm) vp.push(...this.vlaDims(s.type));
      C.vlaParams = vp.length ? (F) => { for (const d of vp) d(F); } : null;
      this.block(f.body, true);
      const fall = this.fallOff(f, C.exitSite), rt = this.rt;
      this.emit((F) => { rt.tick(C.exitSite, F, 'fin'); F.ret = fall(F); return OP_RET; });
      for (const g of fn.gotos) {
        const tg = fn.labels.get(g.target);
        const out = [];
        for (const sc of g.scopes) if (!tg.scopes.includes(sc) && sc.idx.length) out.push(...sc.idx);
        g.out = out; g.lab = tg.lab;
      }
      return C;
    } finally {
      this.fn = prev;
    }
  }
  paramStore(s) {
    const i = this.fn.slotOf.get(s);
    if (i === undefined) return () => {};
    const t = s.type, rt = this.rt;
    const site = this.site2(s, 'param', s.tok);
    if (isAgg(t)) return (F, v) => { if (v && v.snap) rt.writeSnap(F.ptrs[i], v, site); };
    const k = CC.kindOf(t), n = t.size, co = this.coerceFn(t);
    return (F, v) => { if (v !== undefined) rt.st(F.ptrs[i], k, n, co(v), site); };
  }
  fallOff(f, site) {
    const ret = f.type.ret;
    if (isVoid(ret)) return () => undefined;
    if (f.sym && f.sym.isMain) return () => 0; // C99 : atteindre la fin de main renvoie 0
    const rt = this.rt, raw = this.rawFn(ret);
    return () => { rt.ub(site, 'noreturn', { fn: f.name }); return raw(rt.rax); };
  }

  /* ---------- outils de génération ---------- */
  emit(f) { this.fn.code.push(f); }
  mklab() { return { pc: -1 }; }
  place(l) { l.pc = this.fn.code.length; }
  jump(l) { this.emit(() => l.pc); }
  temp() { return this.fn.nt++; }
  tmpNode(e, slot) { return { op: 'tmp', type: e.type, slot, loc: e.loc, _hv: false }; }
  // une expression « lourde » contient un appel qui peut suspendre le processus (fonction du programme, appel système, entrée-sortie)
  heavy(e) {
    if (!e || typeof e !== 'object') return false;
    if (e._hv !== undefined) return e._hv;
    let h = false;
    if (e.op === 'call') {
      const fnE = e.fn;
      let target = null;
      if (fnE.op === 'addr' && fnE.fdecay && fnE.e.op === 'var' && fnE.e.sym.kind === 'func') target = fnE.e.sym;
      if (!target) h = true;
      else { const ref = this.ld.funcRef(target); h = !ref.lib || !!(ref.lib.fn && ref.lib.fn.sys); }
      if (!h) h = this.heavy(fnE) || e.args.some((a) => this.heavy(a));
    } else {
      for (const k of ['l', 'r', 'e', 'c', 'a', 'b', 'p', 'i']) if (e[k] && typeof e[k] === 'object' && e[k].op && this.heavy(e[k])) { h = true; break; }
    }
    e._hv = h;
    return h;
  }
  spill(e) {
    if (e.op === 'num' || e.op === 'tmp' || (e.op === 'decay' && e.e.op === 'str')) return e;
    const k = this.temp(), v = isAgg(e.type) ? this.cxS(e) : this.cx(e);
    this.emit((F) => { F.t[k] = v(F); });
    return this.tmpNode(e, k);
  }
  // évalue une liste d'expressions dans l'ordre donné ; celles qui précèdent une expression lourde sont rangées dans un temporaire
  lowSeq(list) {
    let last = -1;
    list.forEach((x, i) => { if (this.heavy(x)) last = i; });
    return list.map((x, i) => { const y = this.low(x); return i < last && !isVoid(x.type) ? this.spill(y) : y; });
  }
  // transforme une expression lourde en expression légère, en émettant les opérations nécessaires avant
  low(e) {
    if (!this.heavy(e)) return e;
    const mk = (o) => { this.site(e); const n = Object.assign({}, e, o); n._hv = false; return n; };
    const save = this.curLoc;
    if (e.loc) this.curLoc = e.loc;
    try {
      switch (e.op) {
        case 'call': return this.lowCall(e);
        case 'land': case 'lor': {
          if (!this.heavy(e.r)) return mk({ l: this.low(e.l) });
          const k = this.temp(), end = this.mklab(), and = e.op === 'land';
          const l = this.truth(this.low(e.l));
          this.emit((F) => { const x = l(F); F.t[k] = x ? 1 : 0; return x === and ? undefined : end.pc; });
          const r = this.truth(this.low(e.r));
          this.emit((F) => { F.t[k] = r(F) ? 1 : 0; });
          this.place(end);
          return this.tmpNode(e, k);
        }
        case 'cond': {
          if (!this.heavy(e.a) && !this.heavy(e.b)) return mk({ c: this.low(e.c) });
          const k = this.temp(), els = this.mklab(), end = this.mklab();
          const c = this.truth(this.low(e.c));
          this.emit((F) => (c(F) ? undefined : els.pc));
          const put = (x) => { const y = this.low(x); if (isVoid(e.type)) this.eff(y); else { const v = isAgg(e.type) ? this.cxS(y) : this.cx(y); this.emit((F) => { F.t[k] = v(F); }); } };
          put(e.a); this.jump(end); this.place(els); put(e.b); this.place(end);
          return this.tmpNode(e, k);
        }
        case 'comma': this.eff(this.low(e.l)); return this.low(e.r);
        case 'assign': case 'opassign': { const [r, l] = this.lowSeq([e.r, e.l]); return mk({ r, l }); }
        case 'padd': { const [p, i] = this.lowSeq([e.p, e.i]); return mk({ p, i }); }
        case 'bin': case 'pcmp': case 'pdiff': { const [l, r] = this.lowSeq([e.l, e.r]); return mk({ l, r }); }
      }
      if (e.e && this.heavy(e.e)) return mk({ e: this.low(e.e) });
      return e; // cas rare : l'appel sera exécuté d'un bloc (rt.invoke)
    } finally { this.curLoc = save; }
  }
  eff(e) { if (e.op === 'tmp' || e.op === 'num') return; const x = this.ex(e); this.emit((F) => { x(F); }); }
  lowCall(e) {
    const rt = this.rt, site = this.site(e), fnE = e.fn;
    let target = null;
    if (fnE.op === 'addr' && fnE.fdecay && fnE.e.op === 'var' && fnE.e.sym.kind === 'func') target = fnE.e.sym;
    const n = e.args.length;
    // les arguments sont évalués de droite à gauche, comme gcc sur x86-64
    const list = (target ? [] : [fnE]).concat(e.args.slice().reverse());
    const lowd = this.lowSeq(list);
    const pf = target ? null : this.cx(lowd.shift());
    const args = lowd.reverse().map((a) => (isAgg(a.type) ? this.cxS(a) : this.cx(a)));
    const ctx = { site, types: e.args.map((a) => a.type), nfixed: e.ft.params.length, variadic: !!e.ft.variadic, name: e.name, node: e, ret: e.type };
    const evalArgs = (F) => { const v = new Array(n); for (let i = n - 1; i >= 0; i--) v[i] = args[i](F); return v; };
    const co = isVoid(e.type) ? null : this.coerceFn(e.type);
    const k = this.temp();
    const user = (F, rec, vals) => { F.pc++; const G2 = rt.enter(rec, vals, site); G2.retSlot = k; G2.co = co; return OP_CALL; };
    const lib = (F, l, vals) => {
      // appel système ou entrée-sortie : peut se bloquer, l'opération sera alors rejouée au réveil
      const th = rt.th;
      const call = th.call || (th.call = { vals, s: {}, name: l.name, site, F, k, co });
      F.t[k] = undefined;
      const r = rt.libcall(l, call.vals, ctx, call.s);
      if (r === CC.BLOCK) return OP_BLOCK;
      th.call = null;
      F.t[k] = co ? co(r) : undefined;
      F.pc++;
      return OP_SYS;
    };
    if (target) {
      const ref = this.ld.funcRef(target);
      if (ref.lib) {
        const l = ref.lib;
        if (!l.fn.sys) this.emit((F) => { const r = rt.libcall(l, evalArgs(F), ctx); F.t[k] = co ? co(r) : undefined; });
        else this.emit((F) => lib(F, l, rt.th.call ? null : evalArgs(F)));
      } else this.emit((F) => user(F, ref.rec, evalArgs(F)));
    } else {
      this.emit((F) => {
        const p = pf(F), fo = rt.funcAt(p);
        if (!fo) throw new Trap('segv', { why: p.a === 0 ? 'callnull' : 'callbad', addr: p.a, site, stack: rt.callStack(site) });
        if (fo.lib) return lib(F, fo.lib, rt.th.call ? null : evalArgs(F));
        return user(F, fo.rec, evalArgs(F));
      });
    }
    return this.tmpNode(e, k);
  }

  /* ---------- instructions ---------- */
  stmt(s) {
    if (!s) return;
    const save = this.curLoc;
    if (s.loc) this.curLoc = s.loc;
    const rt = this.rt;
    try {
      switch (s.op) {
        case 'block': return this.block(s, false);
        case 'decl': return this.declStmt(s);
        case 'expr': return this.exprStmt(s.e, this.site(s));
        case 'if': return this.ifStmt(s);
        case 'while': return this.whileStmt(s);
        case 'do': return this.doStmt(s);
        case 'for': return this.forStmt(s);
        case 'switch': return this.switchStmt(s);
        case 'case': case 'default': case 'label': {
          const lab = this.mklab();
          const live = this.fn.live.slice(), slots = this.fn.lay.slots;
          const before = this.mklab();
          this.fn.labels.set(s, { lab, scopes: this.fn.scopes.slice() });
          if (live.length) {
            // entrée par goto ou case : les déclarations sautées existent, mais sans valeur
            this.jump(before); this.place(lab);
            this.emit((F) => { for (const i of live) if (!slots[i].vla) { const o = F.objs[i]; if (o.st !== LIVE) { o.st = LIVE; rt.poison(o); } } });
            this.place(before);
          } else this.place(lab);
          return this.stmt(s.body);
        }
        case 'break': case 'continue': {
          const st = s.op === 'break' ? this.fn.brk : this.fn.cont, t = st[st.length - 1], site = this.site(s);
          const out = this.leaving(t.depth);
          this.emit((F) => { rt.tick(site, F, 'stmt'); for (const i of out) F.objs[i].st = OUTSCOPE; return t.lab.pc; });
          return;
        }
        case 'goto': {
          const site = this.site(s), g = { target: s.target, scopes: this.fn.scopes.slice(), out: null, lab: null };
          this.fn.gotos.push(g);
          this.emit((F) => { rt.tick(site, F, 'stmt'); for (const i of g.out) F.objs[i].st = OUTSCOPE; return g.lab.pc; });
          return;
        }
        case 'return': return this.returnStmt(s);
        case 'empty': return;
      }
      throw this.internal(s, 'instruction inconnue ' + s.op);
    } finally {
      this.curLoc = save;
    }
  }
  tickOp(site, kind) { const rt = this.rt; this.emit((F) => { rt.tick(site, F, kind || 'stmt'); }); }
  leaving(depth) { const out = []; for (let i = this.fn.scopes.length - 1; i >= depth; i--) out.push(...this.fn.scopes[i].idx); return out; }
  // variable que d'autres fils ou processus peuvent voir : « x++ » se fait alors en deux temps (lire, puis écrire)
  sharedLv(e) {
    if (e.op === 'var') return e.sym.kind !== 'local' && e.sym.kind !== 'param';
    if (e.op === 'deref') return true;
    if (e.op === 'member') return !!e.arrow || this.sharedLv(e.e);
    return false;
  }
  exprStmt(e0, site) {
    const rt = this.rt;
    let e = e0;
    while (e.op === 'conv' && (e.toVoid || isVoid(e.type))) e = e.e;
    if (this.heavy(e)) { this.tickOp(site); e = this.low(e); this.eff(e); return; }
    if ((e.op === 'incdec' && this.sharedLv(e.e)) || (e.op === 'opassign' && this.sharedLv(e.l))) {
      const [rd, wr] = e.op === 'incdec' ? this.incdec(e, true) : this.opassign(e, true);
      const k = this.temp();
      this.emit((F) => { rt.tick(site, F, 'stmt'); F.t[k] = rd(F); });
      this.emit((F) => { wr(F, F.t[k]); });
      return;
    }
    if (e.op === 'assign' && !isAgg(e.type) && this.sharedLv(e.l) && e.r.op !== 'num') {
      this.site(e);
      const k = this.temp(), v = this.cx(e.r);
      this.emit((F) => { rt.tick(site, F, 'stmt'); F.t[k] = v(F); });
      const n = Object.assign({}, e, { r: this.tmpNode(e.r, k) }), w = this.ex(n);
      this.emit((F) => { w(F); });
      return;
    }
    const x = this.ex(e);
    this.emit((F) => { rt.tick(site, F, 'stmt'); x(F); });
  }
  scopeOf(node) {
    const syms = this.fn.scopeSyms.get(node) || [];
    const idx = [];
    let vla = false;
    for (const sym of syms) { const i = this.fn.slotOf.get(sym); if (i === undefined) continue; idx.push(i); if (this.fn.lay.slots[i].vla) vla = true; }
    return { idx, vla };
  }
  openScope(node) {
    const sc = this.scopeOf(node), rt = this.rt;
    if (sc.vla) { sc.sp = this.temp(); this.emit((F) => { F.t[sc.sp] = rt.sp; }); }
    this.fn.scopes.push(sc);
    return { sc, live: this.fn.live.length };
  }
  closeScope(h) {
    const { sc } = h, rt = this.rt, idx = sc.idx;
    this.fn.scopes.pop();
    this.fn.live.length = h.live;
    if (sc.vla) this.emit((F) => { for (const i of idx) F.objs[i].st = OUTSCOPE; rt.sp = F.t[sc.sp]; });
    else if (idx.length) this.emit((F) => { for (const i of idx) F.objs[i].st = OUTSCOPE; });
  }
  block(s, isBody) {
    const own = !isBody && !s.noScope;
    const h = own ? this.openScope(s) : null;
    for (const it of s.items) this.stmt(it);
    if (h) this.closeScope(h);
  }
  declStmt(s) {
    const sym = s.sym, rt = this.rt;
    const i = this.fn.slotOf.get(sym);
    if (i === undefined) return; // jamais utilisée : gcc ne lui réserve aucune place
    const site = this.site(s);
    const slot = this.fn.lay.slots[i];
    this.fn.live.push(i);
    if (slot.vla) {
      const dims = this.vlaDims(sym.type), size = this.dynSize(sym.type);
      this.emit((F) => {
        rt.tick(site, F, 'stmt');
        for (const d of dims) d(F);
        const n = size(F);
        if (!(n >= 0) || n > 0x7fffffff) throw new Trap('stack', { vla: true, size: n, site, stack: rt.callStack(site) });
        rt.allocVLA(F, i, n, site);
      });
      return;
    }
    if (!s.init) { this.emit((F) => { const o = F.objs[i]; o.st = LIVE; rt.poison(o); }); return; }
    const size = sym.type.size, zero = s.zero;
    if (s.init.some((it) => it.expr && this.heavy(it.expr))) {
      this.emit((F) => { rt.tick(site, F, 'stmt'); const o = F.objs[i]; o.st = LIVE; if (zero) rt.fill(F.ptrs[i], 0, size, site); else rt.poison(o); });
      for (const it of s.init) {
        const x = it.expr && this.heavy(it.expr) ? Object.assign({}, it, { expr: this.low(it.expr) }) : it;
        const w = this.initList([x]);
        this.emit((F) => { w(F, F.ptrs[i]); });
      }
      return;
    }
    const init = this.initList(s.init);
    this.emit((F) => {
      rt.tick(site, F, 'stmt');
      const o = F.objs[i];
      o.st = LIVE;
      const p = F.ptrs[i];
      if (zero) rt.fill(p, 0, size, site);
      init(F, p);
    });
  }
  initList(list) {
    const rt = this.rt;
    const ops = list.map((it) => {
      const off = it.off;
      const site = this.site(it, (it.expr && it.expr.loc) || (it.node && it.node.loc) || this.curLoc);
      if (it.bytes) { const bytes = it.bytes; return (F, p) => rt.writeBytes(P(p.a + off, p.o), bytes, site); }
      const t = it.type;
      if (isAgg(t)) { const v = this.cxS(it.expr); return (F, p) => rt.writeSnap(P(p.a + off, p.o), v(F), site); }
      const v = this.cx(it.expr), k = CC.kindOf(t), n = t.size;
      return (F, p) => rt.st(P(p.a + off, p.o), k, n, v(F), site);
    });
    const m = ops.length;
    if (m === 1) return ops[0];
    return (F, p) => { for (let j = 0; j < m; j++) ops[j](F, p); };
  }
  // teste une condition : saute vers « no » si elle est fausse
  test(c, site, kind, no) {
    const rt = this.rt;
    if (this.heavy(c)) {
      this.tickOp(site, kind);
      const t = this.truth(this.low(c));
      this.emit((F) => (t(F) ? undefined : no.pc));
      return;
    }
    const t = this.truth(c);
    this.emit((F) => { rt.tick(site, F, kind); return t(F) ? undefined : no.pc; });
  }
  ifStmt(s) {
    const els = this.mklab(), end = this.mklab();
    this.test(s.c, this.site(s), 'stmt', els);
    this.stmt(s.then);
    if (s.els) { this.jump(end); this.place(els); this.stmt(s.els); this.place(end); } else this.place(els);
  }
  loopBody(s, brk, cont) {
    const d = this.fn.scopes.length;
    this.fn.brk.push({ lab: brk, depth: d }); this.fn.cont.push({ lab: cont, depth: d });
    this.stmt(s);
    this.fn.brk.pop(); this.fn.cont.pop();
  }
  whileStmt(s) {
    const top = this.mklab(), end = this.mklab();
    this.place(top);
    this.test(s.c, this.site(s), 'cond', end);
    this.loopBody(s.body, end, top);
    this.jump(top); this.place(end);
  }
  doStmt(s) {
    const top = this.mklab(), cont = this.mklab(), end = this.mklab();
    this.place(top);
    this.loopBody(s.body, end, cont);
    this.place(cont);
    this.test(s.c, this.site2(s, 'cond', s.c.loc), 'cond', end);
    this.jump(top); this.place(end);
  }
  forStmt(s) {
    const top = this.mklab(), cont = this.mklab(), end = this.mklab(), rt = this.rt;
    const csite = this.site2(s, 'cond', s.c ? s.c.loc : s.loc);
    const h = this.openScope(s);
    if (s.init) this.stmt(s.init);
    this.place(top);
    if (s.c) this.test(s.c, csite, 'cond', end); else this.emit((F) => { rt.tick(csite, F, 'cond'); });
    this.loopBody(s.body, end, cont);
    this.place(cont);
    if (s.step) this.eff(this.low(s.step));
    this.jump(top); this.place(end);
    this.closeScope(h);
  }
  switchStmt(s) {
    const rt = this.rt, site = this.site(s), end = this.mklab(), fn = this.fn;
    if (this.heavy(s.e)) this.tickOp(site);
    const e = this.cx(this.low(s.e)), hv = this.heavy(s.e);
    const map = new Map(), ranges = [];
    for (const c of s.cases) { if (c.hi == null) { if (!map.has(c.v)) map.set(c.v, c); } else ranges.push(c); }
    const dflt = s.dflt, labels = fn.labels;
    this.emit((F) => {
      if (!hv) rt.tick(site, F, 'stmt');
      const v = e(F);
      let t = map.get(v);
      if (t === undefined) {
        t = null;
        for (const c of ranges) if (v >= c.v && v <= c.hi) { t = c; break; }
        if (t === null) t = dflt;
      }
      return t ? labels.get(t).lab.pc : end.pc;
    });
    fn.brk.push({ lab: end, depth: fn.scopes.length });
    this.stmt(s.body);
    fn.brk.pop();
    this.place(end);
  }
  returnStmt(s) {
    const rt = this.rt, site = this.site(s);
    const ret = this.fn.f.type.ret, name = this.fn.name;
    if (!s.e) {
      if (isVoid(ret) || (this.fn.f.sym && this.fn.f.sym.isMain)) { this.emit((F) => { rt.tick(site, F, 'stmt'); F.ret = isVoid(ret) ? undefined : 0; return OP_RET; }); return; }
      const raw = this.rawFn(ret);
      this.emit((F) => { rt.tick(site, F, 'stmt'); rt.ub(site, 'noreturn', { fn: name }); F.ret = raw(rt.rax); return OP_RET; });
      return;
    }
    const hv = this.heavy(s.e);
    if (hv) this.tickOp(site);
    const le = this.low(s.e);
    if (s.discard || isVoid(ret)) { const e = this.ex(le); this.emit((F) => { if (!hv) rt.tick(site, F, 'stmt'); e(F); F.ret = undefined; return OP_RET; }); return; }
    const e = isAgg(le.type) ? this.cxS(le) : this.cx(le);
    this.emit((F) => { if (!hv) rt.tick(site, F, 'stmt'); F.ret = e(F); return OP_RET; });
  }

  /* ---------- expressions : valeur ---------- */
  cx(e) {
    const rt = this.rt;
    switch (e.op) {
      case 'tmp': { const k = e.slot; return (F) => F.t[k]; }
      case 'num': return this.constFn(e);
      case 'var': return this.loadVar(e);
      case 'decay': return this.lv(e.e);
      case 'addr': return this.addrOf(e);
      case 'deref': case 'member': case 'cmplit': {
        if (isAgg(e.type)) return this.cxS(e);
        if (e.op === 'member' && !e.arrow && !this.isLv(e.e)) return this.memberOfRvalue(e);
        const a = this.lv(e), k = CC.kindOf(e.type), n = e.type.size, site = this.site(e);
        if (k < 0) throw this.internal(e, 'lecture d\'une valeur non scalaire (' + CC.typeStr(e.type) + ')');
        return (F) => rt.ld(a(F), k, n, site);
      }
      case 'padd': return this.padd(e);
      case 'pdiff': return this.pdiff(e);
      case 'pcmp': case 'land': case 'lor': case 'not': { const t = this.truth(e); return (F) => (t(F) ? 1 : 0); }
      case 'bin': return this.bin(e);
      case 'neg': case 'pos': case 'bnot': return this.unary(e);
      case 'cond': return this.condExpr(e);
      case 'comma': { const l = this.ex(e.l), r = this.cx(e.r); return (F) => { l(F); return r(F); }; }
      case 'assign': return this.assign(e);
      case 'opassign': return this.opassign(e);
      case 'incdec': return this.incdec(e);
      case 'conv': return this.conv(e);
      case 'call': return this.call(e);
      case 'vlasize': {
        const size = this.dynSize(e.t);
        if (e.e) return size;
        const dims = this.vlaDims(e.t);
        return (F) => { for (const d of dims) d(F); return size(F); };
      }
      case 'str': return this.lv(e);
    }
    throw this.internal(e, 'expression inconnue ' + e.op);
  }
  constFn(e) {
    const t = e.type;
    if (isPtr(t)) { const p = this.ptrFromInt(typeof e.v === 'bigint' ? e.v : (Number(e.v) || 0)); return () => p; }
    if (isFlt(t)) { const v = t.name === 'float' ? Math.fround(Number(e.v)) : Number(e.v); return () => v; }
    if (isVoid(t)) return () => undefined;
    const v = typeof e.v === 'bigint' ? canon(e.v) : e.v;
    return () => v;
  }
  loadVar(e) {
    const s = e.sym, t = e.type, rt = this.rt;
    if (s.kind === 'func') { const p = this.ld.funcP(s); return () => p; }
    if (isAgg(t)) return this.cxS(e);
    const k = CC.kindOf(t), n = t.size, site = this.site(e);
    if (k < 0) throw this.internal(e, `lecture de « ${s.name} » (type ${CC.typeStr(t)})`);
    if (s.kind === 'local' || s.kind === 'param') { const i = this.slotIdx(s, e); return (F) => rt.ld(F.ptrs[i], k, n, site); }
    const p = this.ld.varP(s);
    return () => rt.ld(p, k, n, site);
  }
  addrOf(e) {
    if (e.fdecay) {
      const x = e.e;
      if (x.op === 'var' && x.sym.kind === 'func') { const p = this.ld.funcP(x.sym); return () => p; }
      if (x.op === 'deref') return this.cx(x.e);
      return this.cx(x);
    }
    return this.lv(e.e);
  }
  memberOfRvalue(e) {
    // champ d'une structure qui n'est pas en mémoire (valeur renvoyée par une fonction, ?:…)
    const s = this.cxS(e.e), off = e.field.offset, t = e.type;
    if (isAgg(t)) { const size = t.size; return (F) => subSnap(s(F), off, size); }
    if (t.k === 'array') throw this.internal(e, 'tableau dans une structure temporaire (non pris en charge)');
    const k = CC.kindOf(t), n = t.size;
    return (F) => snapLoad(s(F), off, k, n);
  }

  /* ---------- expressions : adresse (lvalue) ---------- */
  lv(e) {
    switch (e.op) {
      case 'var': {
        const s = e.sym;
        if (s.kind === 'local' || s.kind === 'param') { const i = this.slotIdx(s, e); return (F) => F.ptrs[i]; }
        if (s.kind === 'func') { const p = this.ld.funcP(s); return () => p; }
        const p = this.ld.varP(s);
        return () => p;
      }
      case 'deref': return this.cx(e.e);
      case 'member': {
        if (!e.arrow && !this.isLv(e.e)) throw this.internal(e, 'adresse d\'un champ de structure temporaire (non pris en charge)');
        const off = e.field.offset, b = this.lv(e.e);
        if (off === 0) return b;
        return (F) => { const p = b(F); return P(p.a + off, p.o); };
      }
      case 'str': { const p = this.ld.strP(this.fn ? this.fn.tu : null, e.sid); return () => p; }
      case 'cmplit': return this.cmplit(e);
      case 'conv': if (isAgg(e.type)) return this.lv(e.e); break;
    }
    throw this.internal(e, 'cette expression ne désigne pas une case mémoire (' + e.op + ')');
  }
  cmplit(e) {
    const s = e.sym, i = this.slotIdx(s, e), rt = this.rt;
    const init = e.init && e.init.length ? this.initList(e.init) : null;
    const zero = e.zero, size = e.type.size, site = this.site(e);
    return (F) => {
      const o = F.objs[i];
      o.st = LIVE;
      const p = F.ptrs[i];
      if (zero) rt.fill(p, 0, size, site); else rt.poison(o);
      if (init !== null) init(F, p);
      return p;
    };
  }

  /* ---------- expressions : structures (valeurs) ---------- */
  cxS(e) {
    const rt = this.rt, size = e.type.size, site = this.site(e);
    switch (e.op) {
      case 'tmp': { const k = e.slot; return (F) => F.t[k]; }
      case 'var': case 'deref': case 'cmplit': { const a = this.lv(e); return (F) => rt.readSnap(a(F), size, site); }
      case 'member':
        if (e.arrow || this.isLv(e.e)) { const a = this.lv(e); return (F) => rt.readSnap(a(F), size, site); }
        return this.memberOfRvalue(e);
      case 'call': return this.call(e);
      case 'assign': return this.assign(e);
      case 'cond': { const c = this.truth(e.c), a = this.cxS(e.a), b = this.cxS(e.b); return (F) => (c(F) ? a(F) : b(F)); }
      case 'comma': { const l = this.ex(e.l), r = this.cxS(e.r); return (F) => { l(F); return r(F); }; }
      case 'conv': return this.cxS(e.e);
    }
    throw this.internal(e, 'valeur de structure non prise en charge (' + e.op + ')');
  }

  /* ---------- expressions : effet seulement ---------- */
  ex(e) {
    switch (e.op) {
      case 'conv': if (e.toVoid || isVoid(e.type)) return this.ex(e.e); break;
      case 'comma': { const l = this.ex(e.l), r = this.ex(e.r); return (F) => { l(F); r(F); }; }
      case 'cond': { const c = this.truth(e.c), a = this.ex(e.a), b = this.ex(e.b); return (F) => { if (c(F)) a(F); else b(F); }; }
      case 'call': return this.call(e);
      case 'land': case 'lor': return this.truth(e);
    }
    if (isAgg(e.type)) return this.cxS(e);
    return this.cx(e);
  }

  /* ---------- conditions (booléens JS) ---------- */
  truth(e) {
    switch (e.op) {
      case 'bin':
        if (CMP.has(e.bop)) {
          const l = this.cx(e.l), r = this.cx(e.r);
          switch (e.bop) {
            case '<': return (F) => l(F) < r(F);
            case '>': return (F) => l(F) > r(F);
            case '<=': return (F) => l(F) <= r(F);
            case '>=': return (F) => l(F) >= r(F);
            case '==': return (F) => l(F) === r(F);
            case '!=': return (F) => l(F) !== r(F);
          }
        }
        break;
      case 'pcmp': {
        const l = this.cx(e.l), r = this.cx(e.r);
        switch (e.bop) {
          case '<': return (F) => l(F).a < r(F).a;
          case '>': return (F) => l(F).a > r(F).a;
          case '<=': return (F) => l(F).a <= r(F).a;
          case '>=': return (F) => l(F).a >= r(F).a;
          case '==': return (F) => l(F).a === r(F).a;
          case '!=': return (F) => l(F).a !== r(F).a;
        }
        break;
      }
      case 'land': { const a = this.truth(e.l), b = this.truth(e.r); return (F) => a(F) && b(F); }
      case 'lor': { const a = this.truth(e.l), b = this.truth(e.r); return (F) => a(F) || b(F); }
      case 'not': { const a = this.truth(e.e); return (F) => !a(F); }
      case 'num': { const v = isPtr(e.type) ? Number(e.v) !== 0 : (typeof e.v === 'bigint' ? e.v !== 0n : e.v !== 0); return () => v; }
    }
    const v = this.cx(e);
    if (isPtr(e.type)) return (F) => v(F).a !== 0;
    return (F) => v(F) !== 0;
  }

  /* ---------- arithmétique ---------- */
  binOp(op, t, site) {
    const self = this;
    if (isFlt(t)) {
      const fr = t.name === 'float';
      switch (op) {
        case '+': return fr ? (a, b) => Math.fround(a + b) : (a, b) => a + b;
        case '-': return fr ? (a, b) => Math.fround(a - b) : (a, b) => a - b;
        case '*': return fr ? (a, b) => Math.fround(a * b) : (a, b) => a * b;
        case '/': return fr ? (a, b) => Math.fround(a / b) : (a, b) => a / b;
      }
      throw this.internal(null, 'opération réelle ' + op);
    }
    if (t.size <= 4) {
      if (t.signed) {
        switch (op) {
          case '+': return (a, b) => { const r = a + b; if (r > I32MAX || r < I32MIN) { self.ovf(site, op, a, b, t); return r | 0; } return r; };
          case '-': return (a, b) => { const r = a - b; if (r > I32MAX || r < I32MIN) { self.ovf(site, op, a, b, t); return r | 0; } return r; };
          case '*': return (a, b) => { const r = a * b; if (r > I32MAX || r < I32MIN) { self.ovf(site, op, a, b, t); return Math.imul(a, b); } return r || 0; };
          case '/': return (a, b) => { if (b === 0) self.fpe(site, 'div0'); if (b === -1 && a === I32MIN) self.fpe(site, 'divovf'); return (a / b) | 0; };
          case '%': return (a, b) => { if (b === 0) self.fpe(site, 'div0'); if (b === -1 && a === I32MIN) self.fpe(site, 'divovf'); return (a % b) | 0; };
          case '<<': return (a, b) => { const n = Number(b); if (n < 0 || n > 31) self.shiftUB(site, n, 32); return a << (n & 31); };
          case '>>': return (a, b) => { const n = Number(b); if (n < 0 || n > 31) self.shiftUB(site, n, 32); return a >> (n & 31); };
          case '&': return (a, b) => a & b;
          case '|': return (a, b) => a | b;
          case '^': return (a, b) => a ^ b;
        }
      } else {
        switch (op) {
          case '+': return (a, b) => (a + b) >>> 0;
          case '-': return (a, b) => (a - b) >>> 0;
          case '*': return (a, b) => Math.imul(a, b) >>> 0;
          case '/': return (a, b) => { if (b === 0) self.fpe(site, 'div0'); return (a / b) >>> 0; };
          case '%': return (a, b) => { if (b === 0) self.fpe(site, 'div0'); return a % b; };
          case '<<': return (a, b) => { const n = Number(b); if (n < 0 || n > 31) self.shiftUB(site, n, 32); return (a << (n & 31)) >>> 0; };
          case '>>': return (a, b) => { const n = Number(b); if (n < 0 || n > 31) self.shiftUB(site, n, 32); return a >>> (n & 31); };
          case '&': return (a, b) => (a & b) >>> 0;
          case '|': return (a, b) => (a | b) >>> 0;
          case '^': return (a, b) => (a ^ b) >>> 0;
        }
      }
      throw this.internal(null, 'opération entière ' + op);
    }
    const s = !!t.signed;
    const chk = (r, a, b) => { if (OVF) { OVF = false; self.ovf(site, op, a, b, t); } return r; };
    switch (op) {
      case '+': return s ? (a, b) => chk(I64.add(a, b, true), a, b) : (a, b) => I64.add(a, b, false);
      case '-': return s ? (a, b) => chk(I64.sub(a, b, true), a, b) : (a, b) => I64.sub(a, b, false);
      case '*': return s ? (a, b) => chk(I64.mul(a, b, true), a, b) : (a, b) => I64.mul(a, b, false);
      case '/': return (a, b) => { if (b === 0) self.fpe(site, 'div0'); const r = I64.div(a, b, s); if (r === null) self.fpe(site, 'divovf'); return r; };
      case '%': return (a, b) => { if (b === 0) self.fpe(site, 'div0'); const r = I64.mod(a, b, s); if (r === null) self.fpe(site, 'divovf'); return r; };
      case '<<': return (a, b) => { const n = Number(b); if (n < 0 || n > 63) self.shiftUB(site, n, 64); return I64.shl(a, n & 63, s); };
      case '>>': return (a, b) => { const n = Number(b); if (n < 0 || n > 63) self.shiftUB(site, n, 64); return I64.shr(a, n & 63); };
      case '&': return (a, b) => I64.and(a, b, s);
      case '|': return (a, b) => I64.or(a, b, s);
      case '^': return (a, b) => I64.xor(a, b, s);
    }
    throw this.internal(null, 'opération 64 bits ' + op);
  }
  bin(e) {
    if (CMP.has(e.bop)) { const t = this.truth(e); return (F) => (t(F) ? 1 : 0); }
    const l = this.cx(e.l), r = this.cx(e.r), op = this.binOp(e.bop, e.type, this.site(e));
    return (F) => { const a = l(F); return op(a, r(F)); };
  }
  unary(e) {
    const v = this.cx(e.e), t = e.type, site = this.site(e);
    if (e.op === 'pos') return v;
    if (e.op === 'neg') {
      if (isFlt(t)) return (F) => -v(F);
      if (t.size <= 4) {
        return t.signed
          ? (F) => { const x = v(F); if (x === I32MIN) { this.ovf(site, '-', x, null, t); return x; } return -x || 0; }
          : (F) => (-v(F)) >>> 0;
      }
      if (t.signed) return (F) => { const x = v(F); const r = I64.neg(x, true); if (OVF) { OVF = false; this.ovf(site, '-', x, null, t); } return r; };
      return (F) => I64.neg(v(F), false);
    }
    if (t.size <= 4) return t.signed ? (F) => ~v(F) : (F) => (~v(F)) >>> 0;
    const s = !!t.signed;
    return (F) => I64.not(v(F), s);
  }
  padd(e) {
    const pf = this.cx(e.p), inf = this.cx(e.i), es = this.elemSize(e.type.to), neg = e.neg, add = this.ptrAdd;
    if (typeof es === 'number') {
      const m = neg ? -es : es;
      return (F) => { const p = pf(F), i = inf(F); return add(p, (typeof i === 'number' ? i : Number(i)) * m); };
    }
    return (F) => { const p = pf(F), i = Number(inf(F)), s = es(F); return add(p, neg ? -i * s : i * s); };
  }
  pdiff(e) {
    const l = this.cx(e.l), r = this.cx(e.r), es = this.elemSize(e.l.type.to), nar = narrowFn(e.type);
    if (typeof es === 'number') {
      if (es <= 1) return (F) => { const a = l(F).a; return nar(a - r(F).a); };
      return (F) => { const a = l(F).a; return nar(Math.trunc((a - r(F).a) / es) || 0); };
    }
    return (F) => { const a = l(F).a, b = r(F).a, s = es(F) || 1; return nar(Math.trunc((a - b) / s) || 0); };
  }
  condExpr(e) {
    const c = this.truth(e.c);
    if (isVoid(e.type)) { const a = this.ex(e.a), b = this.ex(e.b); return (F) => { if (c(F)) a(F); else b(F); return undefined; }; }
    if (isAgg(e.type)) return this.cxS(e);
    const a = this.cx(e.a), b = this.cx(e.b);
    return (F) => (c(F) ? a(F) : b(F));
  }
  convFn(from, to) {
    if (isVoid(to)) return () => undefined;
    if (isPtr(to)) {
      if (isPtr(from)) return ID;
      return this.ptrFromInt;
    }
    if (isInt(to)) {
      if (isPtr(from)) {
        if (to.isBool) return (p) => (p.a !== 0 ? 1 : 0);
        const nar = narrowFn(to);
        return (p) => nar(p.a);
      }
      if (isFlt(from)) return f2iFn(to);
      if (to.isBool) return (v) => (v !== 0 ? 1 : 0);
      if (from.isBool) return ID;
      if (to.size === from.size && to.signed === from.signed) return ID;
      if (to.size > from.size && (to.signed || !from.signed)) return ID;
      return narrowFn(to);
    }
    if (isFlt(to)) {
      const fl = to.name === 'float';
      if (isFlt(from)) return fl && from.name !== 'float' ? Math.fround : ID;
      if (isInt(from)) return fl ? (v) => Math.fround(Number(v)) : (v) => Number(v);
      if (isPtr(from)) return (p) => p.a;
    }
    return ID;
  }
  conv(e) {
    if (e.toVoid || isVoid(e.type)) { const x = this.ex(e.e); return (F) => { x(F); return undefined; }; }
    if (isAgg(e.type)) return this.cxS(e.e);
    const x = this.cx(e.e);
    const f = this.convFn(e.e.type, e.type);
    if (f === ID) return x;
    return (F) => f(x(F));
  }
  assign(e) {
    const rt = this.rt, t = e.type, site = this.site(e);
    if (isAgg(t)) {
      const r = this.cxS(e.r), l = this.lv(e.l);
      return (F) => { const v = r(F); rt.writeSnap(l(F), v, site); return v; };
    }
    const r = this.cx(e.r), l = this.lv(e.l), k = CC.kindOf(t), n = t.size;
    return (F) => { const v = r(F); rt.st(l(F), k, n, v, site); return v; };
  }
  // split : renvoie [lire, écrire] séparément (accès à une variable partagée)
  opassign(e, split) {
    const rt = this.rt, lt = e.type, site = this.site(e);
    const l = this.lv(e.l), r = this.cx(e.r), k = CC.kindOf(lt), n = lt.size;
    if (e.ptr) {
      const es = this.elemSize(lt.to), neg = e.bop === '-', add = this.ptrAdd;
      const rd = (F) => {
        const d = Number(r(F)), p = l(F), v = rt.ld(p, k, n, site);
        const s = typeof es === 'number' ? es : es(F);
        return [p, add(v, neg ? -d * s : d * s)];
      };
      const wr = (F, q) => { rt.st(q[0], k, n, q[1], site); return q[1]; };
      return split ? [rd, wr] : (F) => wr(F, rd(F));
    }
    const ct = e.ct || lt;
    const toCt = this.convFn(lt, ct), back = this.convFn(ct, lt), op = this.binOp(e.bop, ct, site);
    if (split) return [(F) => { const b = r(F), p = l(F); return [p, back(op(toCt(rt.ld(p, k, n, site)), b))]; }, (F, q) => rt.st(q[0], k, n, q[1], site)];
    return (F) => {
      const b = r(F), p = l(F);
      const a = rt.ld(p, k, n, site);
      const v = back(op(toCt(a), b));
      rt.st(p, k, n, v, site);
      return v;
    };
  }
  incdec(e, split) {
    const rt = this.rt, t = e.type, site = this.site(e), l = this.lv(e.e), k = CC.kindOf(t), n = t.size, d = e.delta, pre = e.pre;
    let step;
    if (isPtr(t)) {
      const es = this.elemSize(t.to), add = this.ptrAdd;
      step = typeof es === 'number' ? (v) => add(v, d * es) : (v, F) => add(v, d * es(F));
    } else if (isFlt(t)) step = t.name === 'float' ? (v) => Math.fround(v + d) : (v) => v + d;
    else if (t.isBool) step = (v) => (d > 0 ? 1 : (v ? 0 : 1));
    else if (t.size < 4) { const nar = narrowFn(t); step = (v) => nar(v + d); }
    else if (t.size === 4) {
      step = t.signed
        ? (v) => { const r = v + d; if (r > I32MAX || r < I32MIN) { this.ovf(site, d > 0 ? '++' : '--', v, null, t); return r | 0; } return r; }
        : (v) => (v + d) >>> 0;
    } else {
      step = t.signed
        ? (v) => { const r = I64.add(v, d, true); if (OVF) { OVF = false; this.ovf(site, d > 0 ? '++' : '--', v, null, t); } return r; }
        : (v) => I64.add(v, d, false);
    }
    if (split) return [(F) => { const p = l(F); return [p, step(rt.ld(p, k, n, site), F)]; }, (F, q) => rt.st(q[0], k, n, q[1], site)];
    return (F) => {
      const p = l(F);
      const v = rt.ld(p, k, n, site);
      const nv = step(v, F);
      rt.st(p, k, n, nv, site);
      return pre ? nv : v;
    };
  }

  /* ---------- appels ---------- */
  call(e) {
    const rt = this.rt, site = this.site(e);
    const n = e.args.length;
    const args = e.args.map((a) => (isAgg(a.type) ? this.cxS(a) : this.cx(a)));
    const ctx = { site, types: e.args.map((a) => a.type), nfixed: e.ft.params.length, variadic: !!e.ft.variadic, name: e.name, node: e, ret: e.type };
    // les arguments sont évalués de droite à gauche, comme gcc sur x86-64
    const evalArgs = n === 0 ? () => []
      : n === 1 ? (F) => [args[0](F)]
        : n === 2 ? (F) => { const b = args[1](F); return [args[0](F), b]; }
          : (F) => { const v = new Array(n); for (let i = n - 1; i >= 0; i--) v[i] = args[i](F); return v; };
    const co = isVoid(e.type) ? null : this.coerceFn(e.type);
    const fnE = e.fn;
    let target = null;
    if (fnE.op === 'addr' && fnE.fdecay && fnE.e.op === 'var' && fnE.e.sym.kind === 'func') target = fnE.e.sym;
    if (target) {
      const ref = this.ld.funcRef(target);
      if (ref.lib) {
        const lib = ref.lib;
        // gcc calcule lui-même strcmp sur deux chaînes littérales (résultat -1, 0 ou 1)
        if ((lib.name === 'strcmp' || lib.name === 'strncmp') && n >= 2) {
          const lit = (a) => { while (a && a.op === 'conv') a = a.e; if (a && a.op === 'decay') a = a.e; return a && a.op === 'str' ? a.bytes : null; };
          const x = lit(e.args[0]), y = lit(e.args[1]);
          const lim = lib.name === 'strncmp' ? (e.args[2].op === 'num' ? Number(e.args[2].v) : null) : Infinity;
          if (x && y && lim !== null) {
            let r = 0;
            for (let i = 0; i < Math.min(lim, Math.max(x.length, y.length)); i++) { const c = (x[i] || 0) - (y[i] || 0); if (c) { r = c < 0 ? -1 : 1; break; } if (!x[i]) break; }
            return () => r;
          }
        }
        if (!co) return (F) => { rt.libcall(lib, evalArgs(F), ctx); return undefined; };
        return (F) => co(rt.libcall(lib, evalArgs(F), ctx));
      }
      const rec = ref.rec;
      if (!co) return (F) => { rt.invoke(rec, evalArgs(F), site, ctx); return undefined; };
      return (F) => co(rt.invoke(rec, evalArgs(F), site, ctx));
    }
    const pf = this.cx(fnE);
    if (!co) return (F) => { const p = pf(F); rt.callPtr(p, evalArgs(F), site, ctx); return undefined; };
    return (F) => { const p = pf(F); return co(rt.callPtr(p, evalArgs(F), site, ctx)); };
  }
}
CC.Gen = Gen;
CC.snapLoad = snapLoad;
CC.subSnap = subSnap;
CC.emptySnap = emptySnap;

})(typeof globalThis !== 'undefined' ? globalThis : this);
