/* Révisions C : moteur « C simulé ».
   codegen.js : transforme l'arbre syntaxique de chaque fonction en fermetures JavaScript
   (une fermeture par instruction ou par expression), place les variables locales sur la pile
   comme gcc 13 -O0 (x86-64, -fstack-protector-strong, vérifié sur de vrais binaires)
   et exécute le programme pas à pas en s'appuyant sur runtime.js. */
(function (G) {
'use strict';
const CC = G.CC;
const { isInt, isFlt, isPtr, isAgg, isVoid } = CC.ty;
const P = CC.P, NULLP = CC.NULLP, Trap = CC.Trap;
const { LIVE, OUTSCOPE } = CC.OBJ;
const K = CC.LDK;
const BRK = 1, CONT = 2, RET = 3, GOTO = 4;
CC.SIG = { BRK, CONT, RET, GOTO };
const I32MIN = -2147483648, I32MAX = 2147483647;
const TWO63 = 9223372036854775808;
const B63 = 1n << 63n;
const canon = CC.canon;
const CMP = new Set(['<', '>', '<=', '>=', '==', '!=']);
const ID = (v) => v;
const ZERO = () => 0;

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

  /* ---------- étiquettes atteignables (goto, case, default) ---------- */
  markTargets(body) {
    const walk = (s) => {
      if (!s) return null;
      let set = null;
      const add = (x) => { if (x) { if (!set) set = new Set(); for (const v of x) set.add(v); } };
      switch (s.op) {
        case 'block': for (const it of s.items) add(walk(it)); break;
        case 'if': add(walk(s.then)); add(walk(s.els)); break;
        case 'while': case 'do': case 'for': add(walk(s.body)); break;
        case 'switch': { const inner = walk(s.body); if (inner) { const labs = [...inner].filter((x) => x.op === 'label'); if (labs.length) add(labs); } break; }
        case 'case': case 'default': case 'label': add([s]); add(walk(s.body)); break;
      }
      s._tg = set;
      return set;
    };
    walk(body);
  }

  /* ---------- fonctions ---------- */
  compileAll() {
    for (const rec of this.ld.recs) rec.code = this.compileFunction(rec.f);
  }
  compileFunction(f) {
    const prev = this.fn;
    const fn = this.fn = { name: f.name, f, loc: f.loc, slotOf: null, scopeSyms: null, lay: null, tu: f.tu };
    try {
      const lay = this.layout(f);
      fn.lay = lay; fn.slotOf = lay.slotOf; fn.scopeSyms = lay.scopeSyms;
      this.markTargets(f.body);
      const C = {
        name: f.name, file: f.tu, line: f.line, f,
        frameSize: lay.frameSize, argArea: lay.argArea, slots: lay.slots, canary: lay.canary,
        ptypes: f.type.params.map((p) => p.type), nparams: f.params.length,
        hasVLA: !!f.hasVLA, ret: f.type.ret,
        pstore: null, vlaParams: null, body: null, fallOff: null, entrySite: null, exitSite: null
      };
      this.curLoc = f.loc;
      C.entrySite = this.site2(f, 'entry', f.loc);
      C.exitSite = this.site2(f, 'exit', { file: f.tu, line: f.endLine || f.line, col: 1 });
      C.pstore = f.params.map((s) => this.paramStore(s));
      const vp = [];
      for (const s of f.params) if (s.type.vm) vp.push(...this.vlaDims(s.type));
      C.vlaParams = vp.length ? (F) => { for (const d of vp) d(F); } : null;
      C.body = this.block(f.body, true);
      C.fallOff = this.fallOff(f, C.exitSite);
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

  /* ---------- instructions ---------- */
  stmt(s) {
    if (!s) return null;
    const save = this.curLoc;
    if (s.loc) this.curLoc = s.loc;
    try {
      switch (s.op) {
        case 'block': return this.block(s, false);
        case 'decl': return this.declStmt(s);
        case 'expr': { const e = this.ex(s.e), rt = this.rt, site = this.site(s); return (F) => { rt.tick(site, F, 'stmt'); e(F); return 0; }; }
        case 'if': return this.ifStmt(s);
        case 'while': return this.whileStmt(s);
        case 'do': return this.doStmt(s);
        case 'for': return this.forStmt(s);
        case 'switch': return this.switchStmt(s);
        case 'case': case 'default': case 'label': { const b = this.stmt(s.body) || ZERO; return (F) => { if (F.seek === s) F.seek = null; return b(F); }; }
        case 'break': { const rt = this.rt, site = this.site(s); return (F) => { rt.tick(site, F, 'stmt'); return BRK; }; }
        case 'continue': { const rt = this.rt, site = this.site(s); return (F) => { rt.tick(site, F, 'stmt'); return CONT; }; }
        case 'goto': { const rt = this.rt, site = this.site(s), t = s.target; return (F) => { rt.tick(site, F, 'stmt'); F.seek = t; return GOTO; }; }
        case 'return': return this.returnStmt(s);
        case 'empty': return null;
      }
      throw this.internal(s, 'instruction inconnue ' + s.op);
    } finally {
      this.curLoc = save;
    }
  }
  scopeExit(node) {
    const syms = this.fn.scopeSyms.get(node);
    if (!syms) return null;
    const idx = [];
    let vla = false;
    for (const sym of syms) {
      const i = this.fn.slotOf.get(sym);
      if (i === undefined) continue;
      idx.push(i);
      if (this.fn.lay.slots[i].vla) vla = true;
    }
    return idx.length ? { idx, vla } : null;
  }
  block(s, isBody) {
    const rt = this.rt;
    const items = [], nodes = [];
    for (const it of s.items) { const c = this.stmt(it); if (c) { items.push(c); nodes.push(it); } }
    const n = items.length;
    const tg = s._tg;
    let run;
    if (!tg) {
      if (n === 0) run = ZERO;
      else if (n === 1) run = items[0];
      else run = (F) => { for (let i = 0; i < n; i++) { const r = items[i](F); if (r !== 0) return r; } return 0; };
    } else {
      // entrée par goto ou par un case : on saute aux instructions qui contiennent la cible
      const declSlot = nodes.map((nd) => (nd.op === 'decl' ? this.fn.slotOf.get(nd.sym) : undefined));
      const slots = this.fn.lay.slots;
      const findItem = (t) => { for (let i = 0; i < n; i++) { const g = nodes[i]._tg; if (g && g.has(t)) return i; } return -1; };
      const skipTo = (F, from, to) => {
        // déclarations sautées : la variable existe, mais sans valeur
        for (let i = from; i < to; i++) {
          const k = declSlot[i];
          if (k !== undefined && !slots[k].vla) { const o = F.objs[k]; if (o.st !== LIVE) { o.st = LIVE; rt.poison(o); } }
        }
      };
      run = (F) => {
        let i = 0;
        if (F.seek !== null) { const j = findItem(F.seek); if (j < 0) return 0; skipTo(F, 0, j); i = j; }
        for (; i < n; i++) {
          const r = items[i](F);
          if (r !== 0) {
            if (r === GOTO && tg.has(F.seek)) { const j = findItem(F.seek); if (j > i) skipTo(F, i + 1, j); i = j - 1; continue; }
            return r;
          }
        }
        return 0;
      };
    }
    if (isBody || s.noScope) return run;
    const ex = this.scopeExit(s);
    if (!ex) return run;
    const idx = ex.idx;
    if (!ex.vla) return (F) => { const r = run(F); for (let j = 0; j < idx.length; j++) F.objs[idx[j]].st = OUTSCOPE; return r; };
    return (F) => { const sp0 = rt.sp; const r = run(F); for (let j = 0; j < idx.length; j++) F.objs[idx[j]].st = OUTSCOPE; rt.sp = sp0; return r; };
  }
  declStmt(s) {
    const sym = s.sym, rt = this.rt;
    const i = this.fn.slotOf.get(sym);
    if (i === undefined) return null; // jamais utilisée : gcc ne lui réserve aucune place
    const site = this.site(s);
    const slot = this.fn.lay.slots[i];
    if (slot.vla) {
      const dims = this.vlaDims(sym.type), size = this.dynSize(sym.type);
      return (F) => {
        rt.tick(site, F, 'stmt');
        for (const d of dims) d(F);
        const n = size(F);
        if (!(n >= 0) || n > 0x7fffffff) throw new Trap('stack', { vla: true, size: n, site, stack: rt.callStack(site) });
        rt.allocVLA(F, i, n, site);
        return 0;
      };
    }
    if (!s.init) return (F) => { const o = F.objs[i]; o.st = LIVE; rt.poison(o); return 0; };
    const init = this.initList(s.init), size = sym.type.size, zero = s.zero;
    return (F) => {
      rt.tick(site, F, 'stmt');
      const o = F.objs[i];
      o.st = LIVE;
      const p = F.ptrs[i];
      if (zero) rt.fill(p, 0, size, site);
      init(F, p);
      return 0;
    };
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
  ifStmt(s) {
    const rt = this.rt, site = this.site(s);
    const c = this.truth(s.c);
    const th = this.stmt(s.then) || ZERO;
    const el = s.els ? (this.stmt(s.els) || ZERO) : null;
    const tg = s._tg;
    if (!tg) {
      if (el) return (F) => { rt.tick(site, F, 'stmt'); return c(F) ? th(F) : el(F); };
      return (F) => { rt.tick(site, F, 'stmt'); return c(F) ? th(F) : 0; };
    }
    const thTg = s.then ? s.then._tg : null;
    return (F) => {
      for (;;) {
        let r;
        if (F.seek !== null) r = thTg && thTg.has(F.seek) ? th(F) : (el ? el(F) : 0);
        else { rt.tick(site, F, 'stmt'); r = c(F) ? th(F) : (el ? el(F) : 0); }
        if (r === GOTO && tg.has(F.seek)) continue;
        return r;
      }
    };
  }
  whileStmt(s) {
    const rt = this.rt, site = this.site(s);
    const c = this.truth(s.c), body = this.stmt(s.body) || ZERO, tg = s._tg;
    return (F) => {
      let seek = tg !== null && F.seek !== null;
      for (;;) {
        if (seek) seek = false;
        else { rt.tick(site, F, 'cond'); if (!c(F)) return 0; }
        const r = body(F);
        if (r !== 0 && r !== CONT) {
          if (r === BRK) return 0;
          if (r === GOTO && tg !== null && tg.has(F.seek)) { seek = true; continue; }
          return r;
        }
      }
    };
  }
  doStmt(s) {
    const rt = this.rt, site = this.site(s), csite = this.site2(s, 'cond', s.c.loc);
    const c = this.truth(s.c), body = this.stmt(s.body) || ZERO, tg = s._tg;
    return (F) => {
      if (F.seek === null) rt.tick(site, F, 'stmt');
      for (;;) {
        const r = body(F);
        if (r !== 0 && r !== CONT) {
          if (r === BRK) return 0;
          if (r === GOTO && tg !== null && tg.has(F.seek)) continue;
          return r;
        }
        rt.tick(csite, F, 'cond');
        if (!c(F)) return 0;
      }
    };
  }
  forStmt(s) {
    const rt = this.rt;
    const csite = this.site2(s, 'cond', s.c ? s.c.loc : s.loc);
    let init = null;
    if (s.init) init = this.stmt(s.init);
    const c = s.c ? this.truth(s.c) : null;
    const step = s.step ? this.ex(s.step) : null;
    const body = this.stmt(s.body) || ZERO;
    const tg = s._tg;
    const run = (F) => {
      let seek = tg !== null && F.seek !== null;
      if (!seek && init !== null) init(F);
      for (;;) {
        if (seek) seek = false;
        else { rt.tick(csite, F, 'cond'); if (c !== null && !c(F)) return 0; }
        const r = body(F);
        if (r !== 0 && r !== CONT) {
          if (r === BRK) return 0;
          if (r === GOTO && tg !== null && tg.has(F.seek)) { seek = true; continue; }
          return r;
        }
        if (step !== null) step(F);
      }
    };
    const ex = this.scopeExit(s);
    if (!ex) return run;
    const idx = ex.idx;
    return (F) => { const sp0 = rt.sp; const r = run(F); for (let j = 0; j < idx.length; j++) F.objs[idx[j]].st = OUTSCOPE; if (ex.vla) rt.sp = sp0; return r; };
  }
  switchStmt(s) {
    const rt = this.rt, site = this.site(s);
    const e = this.cx(s.e);
    const body = this.stmt(s.body) || ZERO;
    const map = new Map(), ranges = [];
    for (const c of s.cases) { if (c.hi == null) { if (!map.has(c.v)) map.set(c.v, c); } else ranges.push(c); }
    const dflt = s.dflt;
    const btg = s.body ? s.body._tg : null;
    return (F) => {
      let r;
      if (F.seek !== null) r = body(F); // entrée par goto dans le corps
      else {
        rt.tick(site, F, 'stmt');
        const v = e(F);
        let t = map.get(v);
        if (t === undefined) {
          t = null;
          for (const c of ranges) if (v >= c.v && v <= c.hi) { t = c; break; }
          if (t === null) t = dflt;
        }
        if (!t) return 0;
        F.seek = t;
        r = body(F);
      }
      for (;;) {
        if (r === BRK) return 0;
        if (r === GOTO && btg !== null && btg.has(F.seek)) { r = body(F); continue; }
        if (r === 0 && F.seek !== null && btg !== null && btg.has(F.seek)) F.seek = null;
        return r;
      }
    };
  }
  returnStmt(s) {
    const rt = this.rt, site = this.site(s);
    const ret = this.fn.f.type.ret;
    if (!s.e) {
      if (isVoid(ret) || (this.fn.f.sym && this.fn.f.sym.isMain)) return (F) => { rt.tick(site, F, 'stmt'); return RET; };
      const raw = this.rawFn(ret);
      return (F) => { rt.tick(site, F, 'stmt'); rt.ub(site, 'noreturn', { fn: this.fn ? this.fn.name : '' }); F.ret = raw(rt.rax); return RET; };
    }
    if (s.discard || isVoid(ret)) { const e = this.ex(s.e); return (F) => { rt.tick(site, F, 'stmt'); e(F); return RET; }; }
    const e = isAgg(s.e.type) ? this.cxS(s.e) : this.cx(s.e);
    return (F) => { rt.tick(site, F, 'stmt'); F.ret = e(F); return RET; };
  }

  /* ---------- expressions : valeur ---------- */
  cx(e) {
    const rt = this.rt;
    switch (e.op) {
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
  opassign(e) {
    const rt = this.rt, lt = e.type, site = this.site(e);
    const l = this.lv(e.l), r = this.cx(e.r), k = CC.kindOf(lt), n = lt.size;
    if (e.ptr) {
      const es = this.elemSize(lt.to), neg = e.bop === '-', add = this.ptrAdd;
      return (F) => {
        const d = Number(r(F)), p = l(F), v = rt.ld(p, k, n, site);
        const s = typeof es === 'number' ? es : es(F);
        const nv = add(v, neg ? -d * s : d * s);
        rt.st(p, k, n, nv, site);
        return nv;
      };
    }
    const ct = e.ct || lt;
    const toCt = this.convFn(lt, ct), back = this.convFn(ct, lt), op = this.binOp(e.bop, ct, site);
    return (F) => {
      const b = r(F), p = l(F);
      const a = rt.ld(p, k, n, site);
      const v = back(op(toCt(a), b));
      rt.st(p, k, n, v, site);
      return v;
    };
  }
  incdec(e) {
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
