/* Révisions Prog Système : moteur « C simulé ».
   runtime.js : mémoire simulée octet par octet (segments text/rodata/data/tas/pile),
   pointeurs avec provenance, allocateur façon glibc (malloc/free/realloc),
   pile d'appels façon gcc x86-64 (canari, adresse de retour), registres pour les
   fonctions variadiques, détection des erreurs mémoire (comme valgrind / AddressSanitizer),
   exécution opération par opération (exec), copie complète d'un processus (fork),
   piles des fils d'exécution et instantanés pour le visualiseur. */
(function (G) {
'use strict';
const CC = G.CC;

/* Fin anormale ou contrôlée du programme */
class Trap extends Error {
  constructor(kind, info) { super(kind); this.kind = kind; this.info = info || {}; }
}
CC.Trap = Trap;

/* Pointeur = adresse + objet d'origine (provenance) */
const P = (a, o) => ({ a, o });
CC.P = P;
const NULLP = P(0, null);
CC.NULLP = NULLP;

const LIVE = 0, FREED = 1, DEAD = 2, OUTSCOPE = 3;
CC.OBJ = { LIVE, FREED, DEAD, OUTSCOPE };
const OP_RET = -1, OP_CALL = -2, OP_BLOCK = -3, OP_SYS = -4;
CC.BLOCK = { block: true }; // renvoyé par un appel système qui doit attendre

class Seg {
  constructor(name, base, size, opts) {
    this.name = name; this.base = base; this.size = size; this.end = base + size;
    this.u8 = new Uint8Array(size); this.dv = new DataView(this.u8.buffer); this.init = new Uint8Array(size);
    this.prov = new Map();
    this.ro = !!(opts && opts.ro); this.exec = !!(opts && opts.exec); this.max = (opts && opts.max) || size;
  }
  growDown(newSize) {
    const u8 = new Uint8Array(newSize), init = new Uint8Array(newSize);
    u8.set(this.u8, newSize - this.size); init.set(this.init, newSize - this.size);
    this.base = this.end - newSize; this.size = newSize;
    this.u8 = u8; this.init = init; this.dv = new DataView(u8.buffer);
  }
  growUp(newSize) {
    const u8 = new Uint8Array(newSize), init = new Uint8Array(newSize);
    u8.set(this.u8); init.set(this.init);
    this.size = newSize; this.end = this.base + newSize;
    this.u8 = u8; this.init = init; this.dv = new DataView(u8.buffer);
  }
}
CC.Seg = Seg;

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
CC.mulberry32 = mulberry32;
const hex = (a) => '0x' + a.toString(16);

/* codes des types de chargement/rangement */
const K = { i8: 0, u8: 1, i16: 2, u16: 3, i32: 4, u32: 5, i64: 6, u64: 7, f32: 8, f64: 9, ptr: 10, bool: 11, f80: 12 };
CC.LDK = K;
CC.kindOf = function (t) {
  if (t.k === 'ptr') return K.ptr;
  if (t.k === 'float') return t.name === 'float' ? K.f32 : t.name === 'double' ? K.f64 : K.f80;
  if (t.k === 'int') {
    if (t.isBool) return K.bool;
    switch (t.size) { case 1: return t.signed ? K.i8 : K.u8; case 2: return t.signed ? K.i16 : K.u16; case 4: return t.signed ? K.i32 : K.u32; default: return t.signed ? K.i64 : K.u64; }
  }
  return -1;
};

class Runtime {
  constructor(prog, opts) {
    opts = opts || {};
    this.prog = prog; this.o = opts;
    this.M = prog.M; this.T = prog.T; this.ps = this.M.ptr;
    this.seed = opts.seed != null ? opts.seed >>> 0 : (Math.random() * 4294967296) >>> 0;
    this.rngState = this.seed;
    this.rng = () => {
      let a = this.rngState | 0; a = a + 0x6D2B79F5 | 0; this.rngState = a;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
    this.aslr = opts.aslr !== false;
    this.events = []; this.eventKeys = new Map();
    this.steps = 0;
    this.frames = [];
    this.onTick = null;           // prévenu à chaque instruction (noyau, visualiseur)
    this.th = { call: null };     // fil d'exécution courant (kernel.js)
    this.threads = [this.th];
    this.sync = 0;                // > 0 : appel imbriqué qu'on ne peut pas suspendre (comparateur de qsort…)
    this.objId = 0;
    this.heapBlocks = new Map(); this.heapSorted = null; this.freedBlocks = [];
    this.stats = { allocs: 0, frees: 0, bytes: 0 };
    this.statics = []; this.staticSorted = null;
    this.funcByAddr = new Map();
    this.atexitFns = [];
    // registres (pour imiter ce que lit printf quand les arguments ne correspondent pas au format)
    this.gprV = [0, 0, 0, 0, 0, 0]; this.gprT = [null, null, null, null, null, null];
    this.xmm = [0, 0, 0, 0, 0, 0, 0, 0];
    this.rax = 0;
    this.layout();
  }

  /* ---------- organisation de la mémoire ---------- */
  layout() {
    const r = (n) => Math.floor(this.rng() * n);
    const A = this.aslr;
    if (this.ps === 8) {
      this.pie = A ? 0x550000000000 + r(0x1000000) * 0x1000 : 0x555555554000;
      this.stackTop = A ? 0x7ffc00000000 + r(0x3ff000) * 0x1000 : 0x7ffffffff000;
      this.libBase = A ? 0x7f0000000000 + r(0x800000) * 0x1000 : 0x7ffff7d80000;
      this.brkRand = A ? r(0x2000) * 0x1000 : 0;
      this.textFirst = 0x169;
      if (this.o && this.o.valgrind) {
        // sous valgrind : pas d'ASLR, programme en 0x108000, pile vers 0x1fff000000 (comme le vrai)
        this.pie = 0x108000; this.stackTop = 0x1ffeffe000; this.libBase = 0x4800000; this.brkRand = 0;
      }
    } else {
      this.pie = A ? 0x56555000 + r(0x300) * 0x1000 : 0x56555000;
      this.stackTop = A ? 0xff800000 + r(0x7f0) * 0x1000 : 0xffffe000;
      this.libBase = A ? 0xf7c00000 + r(0x200) * 0x1000 : 0xf7d80000;
      this.brkRand = A ? r(0x400) * 0x1000 : 0;
      this.textFirst = 0x19d;
    }
    this.minAddr = 0x10000;
    this.stackMax = 8 << 20;
    // valeurs « secrètes » : canari de pile (octet bas nul) et clé du tcache
    this.canary = [0];
    for (let i = 1; i < this.ps; i++) this.canary.push(r(256));
    this.tcacheKey = [];
    for (let i = 0; i < this.ps; i++) this.tcacheKey.push(r(256));
  }
  // appelé par le chargeur (cc.js) après l'édition de liens
  mapSegments(sizes) {
    const al = (x, a) => Math.ceil(x / a) * a;
    const textBase = this.pie + 0x1000;
    this.text = new Seg('text', textBase, Math.max(0x1000, al(sizes.text + this.textFirst + 0x40, 0x1000)), { ro: true, exec: true });
    const roBase = al(this.text.end, 0x1000);
    this.rodata = new Seg('rodata', roBase, Math.max(0x1000, al(sizes.rodata + 8, 0x1000)), { ro: true });
    const dataBase = al(this.rodata.end, 0x1000) + 0x1000;
    this.data = new Seg('data', dataBase, Math.max(0x1000, al(sizes.data + sizes.bss + 0x40, 0x1000)));
    this.dataStart = dataBase + (this.ps === 8 ? 0x10 : 0x8);
    this.heapBase = this.o && this.o.valgrind && this.ps === 8 ? 0x4a7a000 : al(this.data.end, 0x1000) + this.brkRand;
    this.heap = new Seg('heap', this.heapBase, 0x21000, { max: 64 << 20 });
    this.heapTop = this.heapBase + (this.ps === 8 ? 0x290 : 0x190); // tcache_perthread_struct
    this.heapEnd = this.heapBase + 0x21000;
    this.stack = new Seg('stack', this.stackTop - 0x10000, 0x10000, { max: this.stackMax });
    this.lib = new Seg('lib', this.libBase, 0x8000);
    this.segs = [this.stack, this.heap, this.data, this.rodata, this.text, this.lib];
    this.text.init.fill(1); this.rodata.init.fill(1); this.data.init.fill(1); this.lib.init.fill(1);
    // tcache_perthread_struct : en-tête initialisé, contenu à zéro
    this.heap.init.fill(1, 0, this.heapTop - this.heapBase);
    this.initChunkHeader(this.heapBase, this.heapTop - this.heapBase);
    this.tcache = new Map(); this.bins = [];
    this.libTop = this.lib.base + 0x100;
  }
  segAt(a, n) {
    const s = this.stack;
    if (a >= s.base && a + n <= s.end) return s;
    if (a < s.base && a >= s.end - s.max && a + n <= s.end) { this.growStack(a); return s; }
    for (let i = 0; i < this.segs.length; i++) { const g = this.segs[i]; if (a >= g.base && a + n <= g.end) return g; }
    return null;
  }
  growStack(a) {
    const s = this.stack;
    let ns = s.size;
    while (s.end - ns > a) ns *= 2;
    if (ns > s.max) ns = s.max;
    if (s.end - ns > a) return false;
    if (ns > s.size) s.growDown(ns);
    return true;
  }
  addStatic(o) { this.statics.push(o); this.staticSorted = null; return o; }
  // petit objet dans la zone de la bibliothèque (FILE, errno, chaînes de strerror…)
  libAlloc(size, info) {
    const a = Math.ceil(this.libTop / 16) * 16;
    this.libTop = a + size;
    const o = Object.assign({ id: ++this.objId, kind: 'lib', base: a, size, end: a + size, seg: this.lib, st: LIVE, hidden: true }, info || {});
    this.addStatic(o);
    return o;
  }
  findObj(a) {
    // pile : variables des cadres vivants
    if (a >= this.stack.end - this.stackMax && a < this.stack.end) {
      for (let f = this.frames.length - 1; f >= 0; f--) {
        const fr = this.frames[f];
        if (a < fr.sp || a >= fr.hi) continue;
        // plusieurs variables peuvent partager la même case (blocs disjoints) : on préfère celle qui existe
        let alt = null;
        for (const o of fr.objs) if (a >= o.base && (a < o.end || (o.size === 0 && a === o.base))) { if (o.st === LIVE) return o; if (!alt) alt = o; }
        if (fr.vlas) for (const o of fr.vlas) if (a >= o.base && a < o.end) { if (o.st === LIVE) return o; if (!alt) alt = o; }
        if (alt) return alt;
      }
      if (this.argvObjs) for (const o of this.argvObjs) if (a >= o.base && a < o.end) return o;
      // cadres déjà terminés (pointeur vers une variable locale disparue)
      if (this.deadFrames) for (let i = this.deadFrames.length - 1; i >= 0; i--) {
        const o = this.deadFrames[i];
        if (a >= o.base && a < o.end) return o;
      }
      return null;
    }
    for (const th of this.threads) if (th.stack && th.stack !== this.stack && a >= th.stack.base && a < th.stack.end) {
      for (const fr of th.frames) if (a >= fr.sp && a < fr.hi) for (const o of fr.objs) if (a >= o.base && a < o.end) return o;
      return null;
    }
    if (a >= this.heap.base && a < this.heap.end) {
      if (!this.heapSorted) this.heapSorted = [...this.heapBlocks.values()].sort((x, y) => x.base - y.base);
      const arr = this.heapSorted;
      let lo = 0, hi = arr.length - 1, best = null;
      while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m].base <= a) { best = arr[m]; lo = m + 1; } else hi = m - 1; }
      if (best && (a < best.end || (best.size === 0 && a === best.base))) return best;
      // dans un bloc libéré ?
      for (let i = this.freedBlocks.length - 1; i >= 0; i--) { const b = this.freedBlocks[i]; if (a >= b.base && a < Math.max(b.end, b.base + 1)) return b; }
      // dans le rembourrage d'un bloc vivant (entre la fin demandée et la fin du morceau)
      if (best && a < best.chunk + best.csize) return best;
      return null;
    }
    if (!this.staticSorted) this.staticSorted = this.statics.slice().sort((x, y) => x.base - y.base);
    const arr = this.staticSorted;
    let lo = 0, hi = arr.length - 1, best = null;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m].base <= a) { best = arr[m]; lo = m + 1; } else hi = m - 1; }
    if (best && (a < best.end || (best.size === 0 && a === best.base))) return best;
    return null;
  }
  ptrTo(a) { return a === 0 ? NULLP : P(a, this.findObj(a)); }

  /* ---------- accès mémoire ---------- */
  // Vérifie un accès de n octets à p. Renvoie le segment à utiliser, ou lève une Trap (SIGSEGV).
  access(p, n, site, write) {
    const a = p.a;
    const o0 = p.o;
    if (o0 !== null && a >= o0.base && a + n <= o0.end && o0.st === LIVE) {
      if (write && o0.seg.ro) this.segv(site, p, n, write, o0.kind === 'func' ? 'text' : 'ro', o0);
      return o0.seg;
    }
    if (typeof a !== 'number' || !(a >= this.minAddr)) this.segv(site, p, n, write, a === 0 ? 'null' : 'low');
    const seg = this.segAt(a, n);
    if (seg && seg.node) return this.mapped(seg, p, n, site, write);
    let o = o0 || this.findObj(a);
    if (o && o.kind === 'func') o = null;
    if (o) {
      if (o.st === FREED) this.memEvent('uaf', site, { p, n, write, o });
      else if (o.st === DEAD) {
        const ev = this.memEvent('dangling', site, { p, n, write, o });
        const cs = o.frame && o.frame.callSite && o.frame.callSite.loc;
        if (ev && ev.count === 1 && cs && !ev.callSite) { const cur = this.frames[this.frames.length - 1]; ev.callSite = { line: cs.line, file: cs.file || (cur && cur.fn.file), fn: cur ? cur.fn.name : 'main' }; }
      }
      else if (o.st === OUTSCOPE) this.memEvent('scope', site, { p, n, write, o });
      if (a < o.base || a + n > o.end) this.memEvent('oob', site, { p, n, write, o });
    } else if (seg && seg !== this.text && seg !== this.lib) {
      this.memEvent('wild', site, { p, n, write, seg });
    }
    if (!seg) this.segv(site, p, n, write, o ? 'oob-unmapped' : 'unmapped', o);
    if (write && seg.ro) this.segv(site, p, n, write, seg === this.text ? 'text' : 'ro', o);
    return seg;
  }
  // projection d'un fichier ou d'un objet partagé : au-delà de sa fin (arrondie à la page), c'est un SIGBUS
  mapped(seg, p, n, site, write) {
    const end = Math.min(seg.end, seg.base + Math.ceil(seg.node.buf.length / 4096) * 4096);
    if (p.a + n > end) throw new Trap('bus', { site, addr: p.a, n, write, empty: end === seg.base, stack: this.callStack(site) });
    if (write && seg.ro) this.segv(site, p, n, write, 'ro', null);
    if (seg.obj) seg.obj.end = end;
    return seg;
  }
  ld(p, k, n, site) {
    const a = p.a, o = p.o;
    const seg = (o !== null && a >= o.base && a + n <= o.end && o.st === LIVE) ? o.seg : this.access(p, n, site, false);
    const i = a - seg.base;
    const ini = seg.init;
    if (ini[i] === 0 || (n > 1 && (ini[i + n - 1] === 0 || (n > 2 && !this.allInit(ini, i, n))))) this.uninit(p, n, site, seg, i, k);
    const dv = seg.dv;
    switch (k) {
      case 4: return dv.getInt32(i, true);
      case 5: return dv.getUint32(i, true);
      case 0: return dv.getInt8(i);
      case 1: return seg.u8[i];
      case 2: return dv.getInt16(i, true);
      case 3: return dv.getUint16(i, true);
      case 9: return dv.getFloat64(i, true);
      case 8: return dv.getFloat32(i, true);
      case 6: { const hi = dv.getInt32(i + 4, true), lo = dv.getUint32(i, true); if (hi >= -2097152 && hi < 2097152) return hi * 4294967296 + lo; return CC.canon(dv.getBigInt64(i, true)); }
      case 7: { const hi = dv.getUint32(i + 4, true), lo = dv.getUint32(i, true); if (hi < 2097152) return hi * 4294967296 + lo; return CC.canon(dv.getBigUint64(i, true)); }
      case 10: {
        const v = n === 8 ? dv.getInt32(i + 4, true) * 4294967296 + dv.getUint32(i, true) : dv.getUint32(i, true);
        const q = seg.prov.get(a);
        return q !== undefined && q.a === v ? q : (v === 0 ? NULLP : P(v, null));
      }
      case 11: return seg.u8[i];
      case 12: return dv.getFloat64(i, true);
    }
    throw new Error('ld: type inconnu ' + k);
  }
  allInit(ini, i, n) { for (let j = 0; j < n; j++) if (!ini[i + j]) return false; return true; }
  st(p, k, n, v, site) {
    const a = p.a, o = p.o;
    const seg = (o !== null && a >= o.base && a + n <= o.end && o.st === LIVE && !o.seg.ro) ? o.seg : this.access(p, n, site, true);
    const i = a - seg.base;
    const dv = seg.dv;
    switch (k) {
      case 4: case 5: dv.setInt32(i, v | 0, true); break;
      case 0: case 1: case 11: seg.u8[i] = v & 255; break;
      case 2: case 3: dv.setInt16(i, v | 0, true); break;
      case 9: case 12: dv.setFloat64(i, v, true); break;
      case 8: dv.setFloat32(i, v, true); break;
      case 6: case 7:
        if (typeof v === 'number') { dv.setUint32(i, v >>> 0, true); dv.setInt32(i + 4, Math.floor(v / 4294967296) | 0, true); }
        else dv.setBigUint64(i, BigInt.asUintN(64, v), true);
        break;
      case 10: {
        const av = v.a;
        if (n === 8) { dv.setUint32(i, av >>> 0, true); dv.setUint32(i + 4, Math.floor(av / 4294967296) >>> 0, true); }
        else dv.setUint32(i, av >>> 0, true);
        if (v.o !== null) seg.prov.set(a, v); else if (seg.prov.size) seg.prov.delete(a);
        break;
      }
      default: throw new Error('st: type inconnu ' + k);
    }
    const ini = seg.init;
    ini[i] = 1; for (let j = 1; j < n; j++) ini[i + j] = 1;
    if (k === 12 && n > 8) for (let j = 8; j < n; j++) seg.u8[i + j] = 0;
  }
  // octets bruts (pour libc) : renvoie le segment si l'accès est entièrement dans l'objet, sinon null
  range(p, n, site, write) {
    if (n <= 0) return null;
    const o = p.o, a = p.a;
    if (o !== null && a >= o.base && a + n <= o.end && o.st === LIVE && !(write && o.seg.ro)) return o.seg;
    if (o === null && a >= this.minAddr) {
      const f = this.findObj(a);
      if (f && f.kind !== 'func' && a + n <= f.end && f.st === LIVE && !(write && f.seg.ro)) return f.seg;
    }
    return null;
  }
  // copie mémoire (struct, memcpy) avec valeurs d'initialisation et provenance
  copy(dst, src, n, site) {
    if (n <= 0) return;
    const sd = this.range(dst, n, site, true), ss = this.range(src, n, site, false);
    if (sd && ss) {
      const di = dst.a - sd.base, si = src.a - ss.base;
      if (sd === ss) { sd.u8.copyWithin(di, si, si + n); sd.init.copyWithin(di, si, si + n); }
      else { sd.u8.set(ss.u8.subarray(si, si + n), di); sd.init.set(ss.init.subarray(si, si + n), di); }
      const ent = this.provIn(ss, src.a, n);
      this.clearProv(sd, dst.a, n);
      for (const [j, q] of ent) sd.prov.set(dst.a + j, q);
      return;
    }
    // cas dégradé : octet par octet (débordement…), avec les vérifications d'accès
    const tmp = new Array(n), tin = new Array(n);
    for (let j = 0; j < n; j++) { const q = P(src.a + j, src.o); const sg = this.access(q, 1, site, false); tmp[j] = sg.u8[q.a - sg.base]; tin[j] = sg.init[q.a - sg.base]; }
    for (let j = 0; j < n; j++) { const q = P(dst.a + j, dst.o); const sg = this.access(q, 1, site, true); sg.u8[q.a - sg.base] = tmp[j]; sg.init[q.a - sg.base] = tin[j]; }
  }
  provIn(seg, a, n) {
    const ent = [];
    if (!seg.prov.size) return ent;
    if (n <= 64) { for (let j = 0; j < n; j++) { const q = seg.prov.get(a + j); if (q !== undefined) ent.push([j, q]); } }
    else for (const [k, q] of seg.prov) if (k >= a && k < a + n) ent.push([k - a, q]);
    return ent;
  }
  clearProv(seg, a, n) {
    if (!seg.prov.size) return;
    if (n <= 64) { for (let j = 0; j < n; j++) seg.prov.delete(a + j); return; }
    for (const k of [...seg.prov.keys()]) if (k >= a && k < a + n) seg.prov.delete(k);
  }
  fill(dst, byte, n, site) {
    if (n <= 0) return;
    const sd = this.range(dst, n, site, true);
    if (sd) { const di = dst.a - sd.base; sd.u8.fill(byte & 255, di, di + n); sd.init.fill(1, di, di + n); this.clearProv(sd, dst.a, n); return; }
    for (let j = 0; j < n; j++) this.st(P(dst.a + j, dst.o), 1, 1, byte, site);
  }
  poison(o) { const s = o.seg; s.init.fill(0, o.base - s.base, o.end - s.base); }
  // lit une chaîne C (octets jusqu'au '\0', sans le '\0') ; max < 0 : pas de limite
  readCString(p, max, site) {
    const out = [];
    if (max == null) max = -1;
    let o = p.o, a = p.a;
    if (o === null && a >= this.minAddr) { const f = this.findObj(a); if (f && f.st === LIVE && f.kind !== 'func') o = f; }
    if (o !== null && o.st === LIVE && a >= o.base && a < o.end) {
      const seg = o.seg, base = seg.base;
      let i = a - base;
      const lim = o.end - base;
      while (i < lim && (max < 0 || out.length < max)) {
        if (!seg.init[i]) this.uninit(P(base + i, o), 1, site, seg, i, 1);
        const b = seg.u8[i];
        if (b === 0) return out;
        out.push(b); i++;
      }
      if (max >= 0 && out.length >= max) return out;
      a = base + i;
    }
    // dépassement de la fin de l'objet (chaîne non terminée) ou accès hors objet
    for (let guard = 0; guard < 1 << 20; guard++) {
      if (max >= 0 && out.length >= max) return out;
      const b = this.ld(P(a, o), 1, 1, site);
      if (b === 0) return out;
      out.push(b); a++;
    }
    return out;
  }
  writeBytes(p, bytes, site) {
    const n = bytes.length;
    if (!n) return;
    const sd = this.range(p, n, site, true);
    if (sd) { const di = p.a - sd.base; sd.u8.set(bytes, di); sd.init.fill(1, di, di + n); this.clearProv(sd, p.a, n); return; }
    for (let j = 0; j < n; j++) this.st(P(p.a + j, p.o), 1, 1, bytes[j], site);
  }
  readBytes(p, n, site) {
    const sd = this.range(p, n, site, false);
    if (sd) {
      const di = p.a - sd.base;
      for (let j = 0; j < n; j++) if (!sd.init[di + j]) { this.uninit(P(p.a + j, p.o), 1, site, sd, di + j, 1); break; }
      return Array.from(sd.u8.subarray(di, di + n));
    }
    const out = [];
    for (let j = 0; j < n; j++) out.push(this.ld(P(p.a + j, p.o), 1, 1, site));
    return out;
  }
  storeInt(p, v, size, site) { this.st(p, size === 1 ? 0 : size === 2 ? 2 : size === 4 ? 4 : 6, size, v, site); }
  // instantané d'une structure (valeur d'un struct passé ou renvoyé par valeur)
  readSnap(p, size, site) {
    const s = { snap: true, size, u8: new Uint8Array(size), init: new Uint8Array(size), prov: null };
    if (size <= 0) return s;
    const seg = this.range(p, size, site, false);
    if (seg) {
      const i = p.a - seg.base;
      s.u8.set(seg.u8.subarray(i, i + size)); s.init.set(seg.init.subarray(i, i + size));
      for (const [j, q] of this.provIn(seg, p.a, size)) (s.prov || (s.prov = new Map())).set(j, q);
      return s;
    }
    for (let j = 0; j < size; j++) { const q = P(p.a + j, p.o); const sg = this.access(q, 1, site, false); s.u8[j] = sg.u8[q.a - sg.base]; s.init[j] = sg.init[q.a - sg.base]; }
    return s;
  }
  writeSnap(p, s, site) {
    const size = s.size;
    if (size <= 0) return;
    const seg = this.range(p, size, site, true);
    if (seg) {
      const i = p.a - seg.base;
      seg.u8.set(s.u8, i); seg.init.set(s.init, i);
      this.clearProv(seg, p.a, size);
      if (s.prov) for (const [j, q] of s.prov) seg.prov.set(p.a + j, q);
      return;
    }
    for (let j = 0; j < size; j++) { const q = P(p.a + j, p.o); const sg = this.access(q, 1, site, true); sg.u8[q.a - sg.base] = s.u8[j]; sg.init[q.a - sg.base] = s.init[j]; }
  }
  // lecture sans aucune vérification (pour fabriquer des « valeurs résiduelles »)
  peekRaw(a, n) {
    const seg = this.segAt(a, n);
    if (!seg) return 0;
    const i = a - seg.base;
    if (n === 8) return seg.dv.getUint32(i + 4, true) * 4294967296 + seg.dv.getUint32(i, true);
    return seg.dv.getUint32(i, true);
  }

  /* ---------- erreurs ---------- */
  segv(site, p, n, write, why, o) {
    throw new Trap('segv', { site, addr: p.a, n, write, why, obj: o ? this.objInfo(o, p.a) : null, stack: this.callStack(site) });
  }
  objInfo(o, a) {
    return { name: o.name, kind: o.kind, base: o.base, size: o.size, type: o.type, st: o.st, fn: o.fnName, off: a != null ? a - o.base : 0,
      allocSite: o.allocSite, allocStack: o.allocStack, freeSite: o.freeSite, freeStack: o.freeStack, how: o.how, text: o.text, id: o.id, reallocated: !!o.reallocated };
  }
  uninit(p, n, site, seg, i, k) {
    const o = p.o || this.findObj(p.a);
    this.memEvent('uninit', site, { p, n, o, value: this.peekValue(seg, i, n, k) });
  }
  peekValue(seg, i, n, k) {
    try {
      const dv = seg.dv;
      if (k === 9) return dv.getFloat64(i, true);
      if (k === 8) return dv.getFloat32(i, true);
      if (n === 4) return k === 5 ? dv.getUint32(i, true) : dv.getInt32(i, true);
      if (n === 1) return k === 1 ? seg.u8[i] : dv.getInt8(i);
      if (n === 2) return dv.getInt16(i, true);
      if (n === 8) return k === 10 ? hex(Number(dv.getBigUint64(i, true))) : String(dv.getBigInt64(i, true));
    } catch (e) { /* ignore */ }
    return '?';
  }
  memEvent(kind, site, d) {
    const key = kind + '@' + (site ? site.id : '?');
    let ev = this.eventKeys.get(key);
    if (ev) { ev.count++; return ev; }
    ev = { kind, site, count: 1, step: this.steps, stack: this.callStack(site), write: !!d.write, size: d.n, addr: d.p ? d.p.a : 0 };
    if (d.o) ev.obj = this.objInfo(d.o, d.p ? d.p.a : null);
    if (d.seg) ev.seg = d.seg.name;
    if ('value' in d) ev.value = d.value;
    if (this.events.length < 300) this.events.push(ev);
    this.eventKeys.set(key, ev);
    if (this.o.strict && kind !== 'leak') throw new Trap('memerr', { event: ev });
    return ev;
  }
  ub(site, what, extra) {
    const key = 'ub:' + what + '@' + (site ? site.id : '?');
    const ex = this.eventKeys.get(key);
    if (ex) { ex.count++; return ex; }
    const ev = Object.assign({ kind: 'ub', what, site, count: 1, step: this.steps, stack: this.callStack(site) }, extra || {});
    if (this.events.length < 300) this.events.push(ev);
    this.eventKeys.set(key, ev);
    return ev;
  }
  callStack(site) {
    const st = [];
    for (let i = this.frames.length - 1; i >= 0; i--) {
      const f = this.frames[i];
      st.push({ fn: f.fn.name, line: i === this.frames.length - 1 && site && site.loc ? site.loc.line : f.line, file: f.fn.file });
    }
    return st;
  }

  /* ---------- pile d'appels ---------- */
  // fn : fonction compilée {name, frameSize, argArea, slots:[{name, type, off, size, param}], canary}
  pushFrame(fn, callSite) {
    const ps = this.ps;
    const sp0 = this.sp - (fn.argArea || 0);
    const fp = sp0 - 2 * ps;
    const sp = fp - fn.frameSize;
    if (this.stack.end - sp > this.stackMax) throw new Trap('stack', { fn: fn.name, depth: this.frames.length, site: callSite, stack: this.callStack(callSite) });
    if (sp < this.stack.base) this.growStack(sp - 4096);
    const seg = this.stack, base = seg.base;
    // adresse de retour + ancien rbp
    const ra = this.retAddr(callSite);
    this.rawPtr(seg, fp + ps, ra);
    this.rawPtr(seg, fp, this.frames.length ? this.frames[this.frames.length - 1].fp : 1);
    seg.init.fill(1, fp - base, fp + 2 * ps - base);
    seg.prov.delete(fp); seg.prov.delete(fp + ps);
    // les octets du cadre gardent leurs anciennes valeurs, mais sont « non initialisés »
    seg.init.fill(0, sp - base, fp - base);
    if (fn.canary) { for (let i = 0; i < ps; i++) seg.u8[fp - ps + i - base] = this.canary[i]; seg.init.fill(1, fp - ps - base, fp - base); }
    const n = fn.slots.length;
    const fr = { fn, fp, sp, sp0, hi: fp + 2 * ps + (fn.argArea || 0), objs: new Array(n), ptrs: new Array(n), line: fn.line, vlas: null,
      ret: undefined, code: fn.code, pc: 0, t: [], onRet: null, retSlot: -1, co: null, vlaN: null, depth: this.frames.length, callSite };
    for (let i = 0; i < n; i++) {
      const s = fn.slots[i];
      // tableau à taille variable : sa place n'est réservée qu'à la déclaration (allocVLA)
      const b = s.vla ? 0 : fp + s.off;
      const o = { id: ++this.objId, kind: 'stack', base: b, size: s.size, end: b + s.size, seg, st: s.param ? LIVE : OUTSCOPE,
        name: s.name, type: s.type, fnName: fn.name, frame: fr, hidden: s.hidden || s.vla, param: s.param, anon: s.anon };
      fr.objs[i] = o;
      fr.ptrs[i] = P(o.base, o);
    }
    if (fn.argArea) seg.init.fill(0, sp0 - base, sp0 + fn.argArea - base);
    this.sp = sp;
    this.frames.push(fr);
    return fr;
  }
  retAddr(callSite) {
    if (callSite && callSite.retAddr) return callSite.retAddr;
    const base = this.text.base + this.textFirst;
    return base + 0x20 + ((callSite ? callSite.id : 0) * 13) % 0x200;
  }
  popFrame(fr, site) {
    const seg = this.stack, base = seg.base, ps = this.ps;
    if (fr.fn.canary) {
      for (let i = 0; i < ps; i++) if (seg.u8[fr.fp - ps + i - base] !== this.canary[i]) {
        throw new Trap('abort', { why: 'stack-smash', fn: fr.fn.name, site, stack: this.callStack(site) });
      }
    }
    // adresse de retour écrasée → plantage au retour
    const ra = this.rawReadPtr(seg, fr.fp + ps);
    if (ra !== this.retAddr(fr.callSite)) throw new Trap('segv', { why: 'ret', fn: fr.fn.name, addr: ra, site, stack: this.callStack(site) });
    for (const o of fr.objs) o.st = DEAD;
    if (fr.vlas) for (const o of fr.vlas) o.st = DEAD;
    // on garde la trace des derniers objets de pile morts (pour expliquer un pointeur « pendouillant »)
    const dead = this.deadFrames || (this.deadFrames = []);
    for (const o of fr.objs) if (o.size > 0 && !o.hidden) dead.push(o);
    if (dead.length > 200) dead.splice(0, dead.length - 200);
    this.sp = fr.sp0 + (fr.fn.argArea || 0);
    this.frames.pop();
  }
  rawPtr(seg, a, v) {
    const i = a - seg.base;
    if (this.ps === 8) { seg.dv.setUint32(i, v >>> 0, true); seg.dv.setUint32(i + 4, Math.floor(v / 4294967296) >>> 0, true); }
    else seg.dv.setUint32(i, v >>> 0, true);
  }
  rawReadPtr(seg, a) {
    const i = a - seg.base;
    return this.ps === 8 ? seg.dv.getUint32(i + 4, true) * 4294967296 + seg.dv.getUint32(i, true) : seg.dv.getUint32(i, true);
  }
  // tableau à taille variable (VLA) : réservé sur la pile au moment de la déclaration
  allocVLA(fr, slotIdx, size, site) {
    let sp = this.sp - size;
    sp = Math.floor(sp / 16) * 16;
    if (this.stack.end - sp > this.stackMax) throw new Trap('stack', { fn: fr.fn.name, vla: true, size, site, stack: this.callStack(site) });
    if (sp < this.stack.base) this.growStack(sp - 4096);
    this.sp = sp;
    this.stack.init.fill(0, sp - this.stack.base, sp - this.stack.base + size);
    const s = fr.fn.slots[slotIdx];
    const o = { id: ++this.objId, kind: 'stack', base: sp, size, end: sp + size, seg: this.stack, st: LIVE, name: s.name, type: s.type, fnName: fr.fn.name, frame: fr, vla: true };
    (fr.vlas || (fr.vlas = [])).push(o);
    fr.objs[slotIdx] = o;
    fr.ptrs[slotIdx] = P(sp, o);
    return fr.ptrs[slotIdx];
  }

  /* ---------- appels ---------- */
  // registres utilisés pour passer les arguments (x86-64 : rdi, rsi, rdx, rcx, r8, r9 et xmm0-7)
  setRegs(types, vals) {
    if (this.ps !== 8 || !types) return;
    let g = 0, x = 0;
    for (let i = 0; i < vals.length; i++) {
      const t = types[i];
      if (!t) continue;
      if (t.k === 'float') { if (t.name !== 'long double' && x < 8) this.xmm[x++] = vals[i]; }
      else if (t.k === 'int' || t.k === 'ptr') { if (g < 6) { this.gprV[g] = vals[i]; this.gprT[g] = t; g++; } }
    }
  }
  // valeur brute (64 bits non signés) d'un registre général
  gprRaw(i) {
    const v = this.gprV[i], t = this.gprT[i];
    if (v === undefined || v === null) return 0;
    if (typeof v === 'object') return v.a;
    if (t && t.k === 'int' && t.size <= 4) return Number(v) >>> 0;
    if (typeof v === 'bigint') return BigInt.asUintN(64, v);
    return v < 0 ? BigInt.asUintN(64, BigInt(v)) : v;
  }
  // entre dans une fonction du programme : son cadre devient le cadre courant
  enter(rec, vals, site) {
    const C = this.codes.get(rec);
    this.setRegs(C.ptypes, vals);
    const F = this.pushFrame(C, site);
    if (C.hasVLA) F.vlaN = {};
    const np = C.nparams;
    for (let i = 0; i < np; i++) C.pstore[i](F, vals[i]);
    if (C.vlaParams) C.vlaParams(F);
    this.tick(C.entrySite, F, 'call');
    return F;
  }
  leave(F) {
    const r = F.ret, caller = this.frames[this.frames.length - 2];
    this.popFrame(F, F.fn.exitSite);
    if (r !== undefined) this.rax = r;
    if (F.onRet) { if (typeof F.onRet === 'function') F.onRet(r); else this.frameRet(F.onRet, r); }
    else if (caller) caller.t[F.retSlot] = F.co ? F.co(r) : undefined;
  }
  // exécute au plus n opérations du fil courant ; renvoie OP_BLOCK, OP_SYS (appel système terminé) ou 0 (n épuisé, ou pile vide)
  exec(n, floor) {
    floor = floor || 0;
    while (n-- > 0) {
      const F = this.frames[this.frames.length - 1];
      const r = F.code[F.pc](F);
      if (r === undefined) F.pc++;
      else if (r >= 0) F.pc = r;
      else if (r === OP_RET) { this.leave(F); if (this.frames.length <= floor) return 0; }
      else if (r !== OP_CALL) return r;
    }
    return 0;
  }
  // appel imbriqué exécuté d'une traite (comparateur de qsort, atexit…)
  invoke(rec, vals, site) {
    const depth = this.frames.length, saveCall = this.th.call;
    this.th.call = null;
    this.sync++;
    let out;
    const F = this.enter(rec, vals, site);
    F.onRet = (r) => { out = r; };
    while (this.frames.length > depth) {
      const r = this.exec(1e6, depth);
      if (r === OP_BLOCK) throw new Error('Simulateur : appel bloquant à un endroit non pris en charge (' + (this.th.call ? this.th.call.name : '?') + ')');
      if (this.onSync) this.onSync();
    }
    this.sync--;
    this.th.call = saveCall;
    return out;
  }
  funcAt(p) {
    if (p.o && p.o.kind === 'func' && p.o.base === p.a) return p.o;
    return this.funcByAddr.get(p.a) || null;
  }
  callPtr(p, vals, site, ctx) {
    const fo = this.funcAt(p);
    if (!fo) throw new Trap('segv', { why: p.a === 0 ? 'callnull' : 'callbad', addr: p.a, site, stack: this.callStack(site) });
    if (fo.lib) return this.libcall(fo.lib, vals, ctx);
    return this.invoke(fo.rec, vals, site, ctx);
  }
  libcall(lib, vals, ctx, s) {
    this.setRegs(ctx.types, vals);
    const r = lib.fn(this, vals, ctx, s || {});
    if (r !== undefined && r !== CC.BLOCK) this.rax = r;
    return r;
  }

  /* ---------- tas (malloc/free façon glibc) ---------- */
  initChunkHeader(chunk, csize) {
    const seg = this.heap, ps = this.ps;
    this.rawPtr(seg, chunk + ps, csize | 1);
    seg.init.fill(1, chunk + ps - seg.base, chunk + 2 * ps - seg.base);
  }
  chunkSize(req) {
    if (this.ps === 8) return Math.max(32, Math.ceil((req + 8) / 16) * 16);
    return Math.max(16, Math.ceil((req + 4) / 16) * 16);
  }
  ensureHeap(end) {
    if (end <= this.heapEnd) return true;
    const need = end - this.heap.base;
    if (need > this.heap.max) return false;
    let ns = this.heap.size;
    while (ns < need + 0x21000) ns *= 2;
    if (ns > this.heap.max) ns = this.heap.max;
    this.heap.growUp(ns);
    this.heapEnd = this.heap.base + ns;
    return true;
  }
  allocFails() {
    this.allocCount = (this.allocCount || 0) + 1;
    const f = this.o.failAlloc;
    return !!f && (f === this.allocCount || (Array.isArray(f) && f.includes(this.allocCount)));
  }
  // lib : bloc alloué par la bibliothèque (tampon de stdout, FILE…), compté dans les statistiques mais caché
  malloc(req, site, how, lib, noFail) {
    req = Number(req);
    if (!(req >= 0) || req > 0x7fffffff * 16) { this.lastAllocFail = 'huge'; return NULLP; }
    if (!lib && !noFail && this.allocFails()) { this.lastAllocFail = 'injected'; return NULLP; }
    const cs = this.chunkSize(req);
    let chunk = null;
    const tl = this.tcache.get(cs);
    if (tl && tl.length) chunk = tl.pop();
    else {
      // plus petit morceau libre assez grand (on découpe)
      let bi = -1;
      for (let i = 0; i < this.bins.length; i++) if (this.bins[i].csize >= cs && (bi < 0 || this.bins[i].csize < this.bins[bi].csize)) bi = i;
      if (bi >= 0) {
        const b = this.bins[bi];
        chunk = b.chunk;
        if (b.csize - cs >= 32) { b.chunk += cs; b.csize -= cs; this.initChunkHeader(b.chunk, b.csize); }
        else { this.bins.splice(bi, 1); }
      } else {
        chunk = this.heapTop;
        if (!this.ensureHeap(chunk + cs + 0x100)) { this.lastAllocFail = 'full'; return NULLP; }
        this.heapTop += cs;
      }
    }
    const user = chunk + 2 * this.ps;
    this.initChunkHeader(chunk, cs);
    const seg = this.heap;
    seg.init.fill(0, user - seg.base, chunk + cs - seg.base);
    const blk = { id: ++this.objId, kind: 'heap', base: user, size: req, end: user + req, seg, st: LIVE, chunk, csize: cs, how: how || 'malloc',
      allocSite: site, allocStack: this.callStack(site), allocStep: this.steps, name: null, hidden: !!lib, lib: lib || null };
    this.heapBlocks.set(user, blk);
    this.heapSorted = null;
    this.stats.allocs++; this.stats.bytes += req;
    return P(user, blk);
  }
  free(p, site, how) {
    if (p.a === 0) return;
    const blk = this.heapBlocks.get(p.a);
    if (!blk) {
      const o = p.o || this.findObj(p.a);
      if (this.o.valgrind) { this.badFree(p, o, site, how); return; }
      // la glibc lit l'en-tête du morceau (8 octets avant l'adresse) : adresse non mappée → plantage
      if (!o && !this.segAt(p.a - this.ps, this.ps)) throw new Trap('segv', { why: 'free-unmapped', site, addr: p.a - this.ps, stack: this.callStack(site) });
      if (o && o.kind === 'heap' && o.st === FREED && o.base === p.a) {
        throw new Trap('abort', { why: o.csize <= 0x410 ? 'double-free' : 'double-free-big', site, obj: this.objInfo(o, p.a), stack: this.callStack(site) });
      }
      throw new Trap('abort', { why: how === 'realloc' ? 'invalid-realloc' : 'invalid-free', site, obj: o ? this.objInfo(o, p.a) : null, addr: p.a, stack: this.callStack(site) });
    }
    // en-tête du morceau corrompu (débordement depuis le bloc précédent) ?
    const sz = this.rawReadPtr(this.heap, blk.chunk + this.ps);
    if ((sz & ~7) !== blk.csize && !this.o.valgrind) throw new Trap('abort', { why: 'bad-size', site, obj: this.objInfo(blk, p.a), stack: this.callStack(site) });
    this.heapBlocks.delete(p.a);
    this.heapSorted = null;
    blk.st = FREED; blk.freeSite = site; blk.freeStack = this.callStack(site); blk.freeStep = this.steps;
    this.freedBlocks.push(blk);
    if (this.freedBlocks.length > 300) this.freedBlocks.shift();
    this.stats.frees++;
    // valgrind garde les blocs libérés en quarantaine, contenu intact, sans les réutiliser
    if (this.o.valgrind) return;
    // la glibc écrit ses chaînages dans le bloc libéré
    const seg = this.heap, ps = this.ps, u = blk.base;
    const cs = blk.csize;
    let tl = this.tcache.get(cs);
    if (!tl) { tl = []; this.tcache.set(cs, tl); }
    if (cs <= 0x410 && tl.length < 7) {
      const next = tl.length ? tl[tl.length - 1] + 2 * ps : 0;
      this.rawPtr(seg, u, ps === 8 ? this.mangle(u, next) : next);
      if (cs >= 2 * ps + 8) for (let i = 0; i < ps; i++) seg.u8[u + ps + i - seg.base] = this.tcacheKey[i];
      seg.init.fill(1, u - seg.base, Math.min(u + 2 * ps, blk.chunk + cs) - seg.base);
      this.clearProv(seg, u, 2 * ps);
      tl.push(blk.chunk);
    } else {
      const arena = this.libBase + 0x1ecbe0;
      this.rawPtr(seg, u, arena); this.rawPtr(seg, u + ps, arena);
      seg.init.fill(1, u - seg.base, u + 2 * ps - seg.base);
      this.clearProv(seg, u, 2 * ps);
      if (blk.chunk + cs === this.heapTop) this.heapTop = blk.chunk;
      else this.bins.push({ chunk: blk.chunk, csize: cs });
    }
  }
  // sous valgrind, un free() invalide est signalé puis ignoré (le programme continue)
  badFree(p, o, site, how) {
    this.stats.frees++;
    const d = { p, o, how: how === 'realloc' ? 'realloc' : 'free' };
    if (o && o.kind !== 'heap') {
      for (let i = this.frames.length - 1; i >= 0; i--) {
        const fr = this.frames[i];
        if (p.a >= fr.sp && p.a < fr.hi) { d.frameNo = this.frames.length - i; d.frameFn = fr.fn.name; d.frameLine = fr.fn.line; d.frameFile = fr.fn.file; break; }
      }
    }
    const ev = this.memEvent('badfree', site, d);
    if (ev && ev.count === 1) Object.assign(ev, { how: d.how, frameNo: d.frameNo, frameFn: d.frameFn, frameLine: d.frameLine, frameFile: d.frameFile });
  }
  mangle(pos, ptr) {
    // « safe-linking » de la glibc : (pos >> 12) XOR ptr
    return Number((BigInt(pos) >> 12n) ^ BigInt(ptr));
  }
  realloc(p, req, site) {
    req = Number(req);
    if (p.a === 0) return this.malloc(req, site, 'malloc');
    const blk = this.heapBlocks.get(p.a);
    if (!blk) {
      const o = p.o || this.findObj(p.a);
      if (this.o.valgrind) { this.badFree(p, o, site, 'realloc'); return NULLP; }
      if (!o && !this.segAt(p.a - this.ps, this.ps)) throw new Trap('segv', { why: 'free-unmapped', site, addr: p.a - this.ps, stack: this.callStack(site) });
      if (o && o.kind === 'heap' && o.st === FREED) throw new Trap('abort', { why: 'realloc-freed', site, obj: this.objInfo(o, p.a), stack: this.callStack(site) });
      throw new Trap('abort', { why: 'invalid-realloc', site, obj: o ? this.objInfo(o, p.a) : null, addr: p.a, stack: this.callStack(site) });
    }
    if (req === 0) { this.free(p, site); return NULLP; }
    if (this.allocFails()) { this.lastAllocFail = 'injected'; return NULLP; }
    const cs = this.chunkSize(req);
    const grow = (ncs) => {
      const seg = this.heap;
      if (req > blk.size) seg.init.fill(0, blk.base + blk.size - seg.base, blk.base + req - seg.base);
      this.stats.allocs++; this.stats.frees++; this.stats.bytes += req;
      const nb = Object.assign({}, blk, { id: ++this.objId, size: req, end: blk.base + req, csize: ncs, allocSite: site, allocStack: this.callStack(site), how: 'realloc', allocStep: this.steps });
      blk.st = FREED; blk.freeSite = site; blk.freeStack = this.callStack(site); blk.freeStep = this.steps; blk.reallocated = true;
      this.heapBlocks.set(blk.base, nb);
      this.heapSorted = null;
      return P(nb.base, nb);
    };
    // le morceau actuel suffit : même adresse (sous valgrind, realloc déplace toujours le bloc)
    if (cs <= blk.csize && !this.o.valgrind) return grow(blk.csize);
    // agrandir sur place si le bloc touche le sommet du tas
    if (blk.chunk + blk.csize === this.heapTop && !this.o.valgrind && this.ensureHeap(blk.chunk + cs + 0x100)) {
      this.heapTop = blk.chunk + cs;
      this.initChunkHeader(blk.chunk, cs);
      return grow(cs);
    }
    const q = this.malloc(req, site, 'realloc', null, true);
    if (q.a === 0) return q;
    this.copy(q, P(blk.base, blk), Math.min(blk.size, req), site);
    this.free(P(blk.base, blk), site);
    blk.reallocated = true;
    return q;
  }

  /* ---------- pas à pas ---------- */
  tick(site, fr, kind) {
    fr.line = site.loc.line;
    this.steps++;
    if (this.onTick !== null) this.onTick(this, site, fr, kind);
  }
  // variables visibles des cadres du fil courant (visualiseur)
  snapFrames(frames) {
    return (frames || this.frames).map((f) => {
      const vars = [];
      for (const o of f.objs) if (o.st === LIVE && !o.hidden && (o.size !== 0 || o.vla)) vars.push(this.snapObj(o));
      return { name: f.fn.name, line: f.line, vars };
    });
  }
  snapGlobals() { return this.statics.filter((o) => o.kind === 'global' && !o.hidden).map((o) => this.snapObj(o)); }
  // chaîne lisible à cette adresse (pour l'affichage pas à pas), ou null
  peekStr(a) {
    for (const g of this.segs) if (a >= g.base && a < g.end) {
      let r = [], i = a - g.base;
      for (; i < g.u8.length && r.length < 40; i++) { if (!g.init[i]) return null; const c = g.u8[i]; if (!c) return CC.decodeUtf8(r); if (c < 9 || (c > 13 && c < 32)) return null; r.push(c); }
      return r.length >= 40 ? CC.decodeUtf8(r) + '…' : null;
    }
    return null;
  }
  // ce que montre un pointeur (visualiseur) : une fonction, une chaîne, un tableau de chaînes, un bloc (mmap ou malloc)
  peek(a, t) {
    if (!a) return null;
    if (t && t.k === 'ptr' && t.to && t.to.isChar) {
      const l = [];
      for (let b = a, g; l.length < 12 && (g = this.segAt(b, this.ps)) && g.init[b - g.base]; b += this.ps) { const q = this.rawReadPtr(g, b); if (!q) { l.push(null); break; } const s = this.peekStr(q); if (s === null) break; l.push(s); }
      return l.length ? { list: l } : null;
    }
    const s = t && t.isChar ? this.peekStr(a) : null, o = this.findObj(a);
    if (o && o.kind === 'func') return { fn: o.name };
    if (o && o.st === LIVE && (o.kind === 'mmap' || o.kind === 'heap')) {
      const off = a - o.base, i = a - o.seg.base, m = Math.max(0, Math.min((o.len || o.size) - off, 512));
      return { kind: o.kind, name: o.name, shared: !!o.shared, key: o.shared ? o.seg.key || o.seg : null, size: o.len || o.size, off, n: m, bytes: o.seg.u8.slice(i, i + m), init: o.seg.init.slice(i, i + m), str: s };
    }
    return s !== null ? { str: s } : null;
  }
  snapObj(o) {
    const seg = o.seg;
    const i = o.base - seg.base;
    const n = Math.min(o.size, 4096);
    const r = { name: o.name, type: o.type, addr: o.base, size: o.size, kind: o.kind, id: o.id, bytes: seg.u8.slice(i, i + n), init: seg.init.slice(i, i + n) };
    if (o.kind === 'heap') { r.allocLine = o.allocSite && o.allocSite.loc ? o.allocSite.loc.line : 0; r.how = o.how; }
    if (o.fnName) r.fn = o.fnName;
    if (o.param) r.param = true;
    // pointeurs contenus (pour les flèches)
    if (seg.prov.size) {
      const pv = [];
      for (let j = 0; j + this.ps <= n; j++) {
        const q = seg.prov.get(o.base + j);
        if (q !== undefined && this.rawReadPtr(seg, o.base + j) === q.a) pv.push([j, q.a, q.o ? q.o.id : 0]);
      }
      if (pv.length) r.ptrs = pv;
    }
    // ce que montrent les pointeurs contenus dans cette variable (tableau et structure compris)
    const to = {};
    let any = false;
    const walk = (t, off, d) => {
      if (!t || off >= n) return;
      if (t.k === 'ptr') { if (r.init[off]) { const x = this.peek(this.rawReadPtr(seg, o.base + off), t.to); if (x) { to[off] = x; any = true; } } } else if (t.k === 'array' && d < 3) { if (t.of.k === 'ptr' || t.of.k === 'struct') for (let j = 0; j < Math.min(t.n || 0, 16); j++) walk(t.of, off + j * t.of.size, d + 1); } else if ((t.k === 'struct' || t.k === 'union') && d < 3) for (const f of t.fields || []) walk(f.type, off + f.offset, d + 1);
    };
    walk(o.type, 0, 0);
    if (any) r.to = to;
    // char * : la chaîne pointée, pour l'affichage
    if (o.type && o.type.k === 'ptr' && o.type.to && o.type.to.isChar && r.init[0]) { const s = this.peekStr(this.rawReadPtr(seg, o.base)); if (s !== null) r.str = s; }
    return r;
  }

}
CC.Runtime = Runtime;

})(typeof globalThis !== 'undefined' ? globalThis : this);
