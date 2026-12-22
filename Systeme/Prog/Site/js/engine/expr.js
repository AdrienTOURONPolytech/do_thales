/* Révisions Prog Système : moteur « C simulé ».
   expr.js : expressions (priorités, conversions implicites, pointeurs, appels),
   vérification des types, constantes, avertissements façon gcc. */
(function (G) {
'use strict';
const CC = G.CC;
const P = CC.Parser.prototype;
const { isInt, isFlt, isArith, isPtr, isScalar, isAgg, isVoid } = CC.ty;
const L = CC.L;
const ts = (t) => CC.typeStr(t);
// type façon gcc avec « {aka …} » pour les typedef
const gt = (t) => {
  const g = CC.gccType(t);
  if (t.td && t.k !== 'struct' && t.k !== 'union') {
    const u = Object.assign({}, t); delete u.td;
    const a = CC.gccType(u);
    if (a !== g) return `'${g}' {aka '${a}'}`;
  }
  return `'${g}'`;
};
CC.gt = gt;

const BINPREC = { '||': 1, '&&': 2, '|': 3, '^': 4, '&': 5, '==': 6, '!=': 6, '<': 7, '>': 7, '<=': 7, '>=': 7,
  '<<': 8, '>>': 8, '+': 9, '-': 9, '*': 10, '/': 10, '%': 10 };
const ASSIGN_OPS = { '+=': '+', '-=': '-', '*=': '*', '/=': '/', '%=': '%', '<<=': '<<', '>>=': '>>', '&=': '&', '^=': '^', '|=': '|' };
const CMP = new Set(['<', '>', '<=', '>=', '==', '!=']);
const KNOWN_IN_HEADER = { true: 'stdbool.h', false: 'stdbool.h', bool: 'stdbool.h', NULL: 'stddef.h', EXIT_SUCCESS: 'stdlib.h',
  EXIT_FAILURE: 'stdlib.h', EOF: 'stdio.h', stdin: 'stdio.h', stdout: 'stdio.h', stderr: 'stdio.h', INT_MAX: 'limits.h',
  INT_MIN: 'limits.h', UINT_MAX: 'limits.h', CHAR_MAX: 'limits.h', LONG_MAX: 'limits.h', M_PI: 'math.h', RAND_MAX: 'stdlib.h',
  errno: 'errno.h', SIZE_MAX: 'stdint.h' };

/* ---------- utilitaires de types ---------- */
P.promote = function (t) {
  if (isInt(t) && (t.rank < 3 || t.isBool)) return this.T.int;
  if (isInt(t) && t.isEnum) return t.signed ? this.T.int : this.T.uint;
  return t;
};
P.arithConv = function (a, b) {
  const T = this.T;
  if (a.k === 'float' || b.k === 'float') {
    if (a.name === 'long double' || b.name === 'long double') return T.ldouble;
    if (a.name === 'double' || b.name === 'double') return T.double;
    return T.float;
  }
  a = CC.unqual(this.promote(a)); b = CC.unqual(this.promote(b));
  const base = (t) => (t.rank === 5 ? (t.signed ? T.llong : T.ullong) : t.rank === 4 ? (t.signed ? T.long : T.ulong) : (t.signed ? T.int : T.uint));
  a = base(a); b = base(b);
  if (a === b) return a;
  if (a.signed === b.signed) return a.rank >= b.rank ? a : b;
  const u = a.signed ? b : a, s = a.signed ? a : b;
  if (u.rank >= s.rank) return u;
  if (s.size > u.size) return s;
  return T.unsignedOf(s);
};
P.conv = function (e, t, explicit) {
  if (e.type === t && !explicit) return e;
  if (!explicit && CC.sameType(CC.unqual(e.type), CC.unqual(t)) && e.type.k !== 'int') return e;
  if (!explicit && e.type.k === 'int' && t.k === 'int' && e.type.size === t.size && e.type.signed === t.signed && !!e.type.isBool === !!t.isBool) return e;
  // constante : on calcule directement
  if (e.op === 'num' && (isArith(t) || (isPtr(t) && isInt(e.type)))) {
    const v = isFlt(t) ? this.toFloatConst(e.v, t) : isPtr(t) ? CC.normInt(isFlt(e.type) ? Math.trunc(e.v) : e.v, this.T.ulong) : this.toIntConst(e.v, e.type, t);
    return { op: 'num', type: t, v, loc: e.loc, paren: e.paren, fromConv: e, nullConst: isPtr(t) && v === 0 };
  }
  return { op: 'conv', type: t, e, explicit: !!explicit, loc: e.loc, paren: e.paren };
};
P.toFloatConst = function (v, t) {
  const x = typeof v === 'bigint' ? Number(v) : v;
  return t.name === 'float' ? Math.fround(x) : x;
};
P.toIntConst = function (v, from, t) {
  if (isFlt(from)) {
    if (t.isBool) return v !== 0 ? 1 : 0;
    if (!isFinite(v)) return CC.normInt(t.signed ? -(2n ** BigInt(t.size * 8 - 1)) : 0n, t);
    return CC.normInt(BigInt(Math.trunc(v)), t);
  }
  return CC.normInt(v, t);
};
P.convArith = function (e, t) { return this.conv(e, t, false); };
P.wrapInt = function (big, t) { return CC.normInt(big, t); };
const isNullConst = (e) => (e.op === 'num' && isInt(e.type) && Number(e.v) === 0 && !e.notConst) ||
  (e.op === 'num' && e.nullConst) || (e.op === 'conv' && e.explicit && isPtr(e.type) && isVoid(e.type.to) && isNullConst(e.e));
P.isNullConst = isNullConst;
const isLvalue = (e) => e.op === 'var' && e.sym.kind !== 'func' || e.op === 'deref' || e.op === 'str' || e.op === 'cmplit' ||
  (e.op === 'member' && (e.arrow || isLvalue(e.e)));
P.isLvalue = isLvalue;
// nom lisible d'une expression (pour les messages)
const exprName = (e) => {
  if (!e) return '?';
  switch (e.op) {
    case 'var': return e.sym.name;
    case 'num': return String(e.v);
    case 'str': return e.text || '"…"';
    case 'deref': if (e.idx) return `${exprName(e.idx.base)}[${exprName(e.idx.index)}]`; return '*' + exprName(e.e);
    case 'member': return e.arrow ? `${exprName(e.e.e)}->${e.field.name}` : `${exprName(e.e)}.${e.field.name}`;
    case 'addr': return '&' + exprName(e.e);
    case 'decay': case 'conv': return exprName(e.e);
    case 'call': return (e.name || 'f') + '(…)';
    default: return 'expression';
  }
};
CC.exprName = exprName;
P.exprName = exprName;

/* ---------- valeurs ---------- */
P.rval = function (e, forIndex) {
  if (e.type.k === 'array') {
    if (e.op === 'var') e.sym.decayed = true;
    // tableau local qui « s'échappe » (passé à une fonction, copié dans un pointeur…) : on ne suit plus son contenu
    if (!forIndex) { if (e.op === 'var') e.sym.aggEsc = true; else if (e.aggRoot) e.aggRoot.sym.aggEsc = true; }
    return { op: 'decay', type: this.T.ptr(e.type.of), e, loc: e.loc, paren: e.paren };
  }
  if (e.type.k === 'func') return { op: 'addr', type: this.T.ptr(e.type), e, loc: e.loc, paren: e.paren, fdecay: true };
  return e;
};
P.needValue = function (e, what) {
  if (isVoid(e.type)) this.err(e.loc, `Cette expression n'a pas de valeur : ${e.op === 'call' ? `la fonction « ${e.name} » est void (elle ne renvoie rien)` : 'elle est de type void'}${what ? ' ; on ne peut pas ' + what : ''}.`, 'void value not ignored as it ought to be');
  return e;
};
P.requireScalar = function (e, ctx) {
  e = this.needValue(this.rval(e));
  if (isAgg(e.type)) this.err(e.loc, `Une structure (${ts(e.type)}) ne peut pas servir de condition ou de valeur logique : compare plutôt un de ses champs.`, 'used struct type value where scalar is required');
  void ctx;
  return e;
};

/* ---------- expressions ---------- */
P.expr = function () {
  let e = this.assign();
  while (this.is(',')) {
    const t = this.next();
    const r = this.assign();
    if (!this.hasSideEffect(e) && !(e.op === 'conv' && e.explicit && isVoid(e.type))) this.warn(e.loc, 'unused-value', 'La partie à gauche de la virgule ne fait rien (opérateur virgule).', 'left-hand operand of comma expression has no effect');
    const rv = this.rval(r);
    e = { op: 'comma', type: rv.type, l: this.rval(e), r: rv, loc: L(t) };
  }
  return e;
};
P.assign = function () {
  const st0 = this.tok;
  const l = this.condExpr();
  const t = this.tok;
  if (t.k === 'p') {
    // seqLoc : toute l'expression, curseur sur l'opérateur (emplacement des avertissements -Wsequence-point)
    if (t.s === '=') { this.next(); const r = this.assign(); const n = this.mkAssign(l, r, t); n.seqLoc = spanLoc(t, st0, this.prev); return n; }
    const op = ASSIGN_OPS[t.s];
    if (op) { this.next(); const r = this.assign(); const n = this.mkOpAssign(op, l, r, t); n.seqLoc = spanLoc(t, st0, this.prev); return n; }
  }
  return l;
};
P.markSet = function (sym, keep, path) {
  if (!keep) sym.set = true;
  const seq = this.useSeq = (this.useSeq || 0) + 1;
  if (sym.setSeq == null) sym.setSeq = seq;
  (sym.defs || (sym.defs = [])).push({ seq, loops: this.fn && this.fn.loopStack ? this.fn.loopStack.map((l) => l.id) : [], path });
};
/* accès à une case / un champ d'un tableau ou d'une structure locale : on retient le chemin
   (indices constants, « * » pour un indice variable, noms de champs) pour l'avertissement
   « used uninitialized » de gcc, qui suit les cases séparément */
P.aggTrack = function (node, base, comp, caret, endTok) {
  let root = null, path;
  if (base.op === 'var' && base.sym.kind === 'local' && (base.type.k === 'array' || isAgg(base.type))) { root = base; path = [comp]; }
  else if (base.aggRoot && (base.type.k === 'array' || isAgg(base.type))) { root = base.aggRoot; path = base.aggPath.concat([comp]); }
  if (!root) return;
  node.aggRoot = root; node.aggPath = path;
  if (typeof comp === 'object' && comp.any) root.sym.varIdx = true;
  const loc = Object.assign({}, caret);
  if (root.loc && endTok && root.loc.line === caret.line && endTok.line === caret.line) { loc.rcol = root.loc.col; loc.ecol = endTok.ecol; }
  node.accLoc = loc;
  root.acc = node;
};
/* lectures dans une partie évaluée sous condition (droite de && / ||, branches de ?:) : gcc y situe
   l'avertissement « may be used uninitialized » sur l'opérateur */
P.scPush = function () { (this.scStack || (this.scStack = [])).push([]); };
P.scPop = function (loc) {
  const arr = this.scStack.pop();
  for (const u of arr) if (!u.scLoc && loc) u.scLoc = loc;
  const par = this.scStack[this.scStack.length - 1];
  if (par) par.push(...arr);
};
const spanLoc = (tok, st0, end) => { const loc = Object.assign({}, L(tok)); if (st0.line === tok.line && end.line === tok.line && st0.file === tok.file) { loc.rcol = st0.col; loc.ecol = end.ecol; } return loc; };
P.condExpr = function () {
  const st0 = this.tok;
  const c = this.binary(1);
  if (!this.is('?')) return c;
  const q = this.next();
  const fnc = this.fn;
  if (fnc) fnc.cond = (fnc.cond || 0) + 1;
  this.scPush();
  const a = this.is(':') ? c : this.expr();
  if (!this.is(':')) this.err(L(this.tok), `L'opérateur ternaire s'écrit « condition ? valeur_si_vrai : valeur_si_faux » : il manque le « : ».`, `expected ':' ${CC.tokDescGcc(this.tok)}`);
  const colon = this.next();
  const b = this.condExpr();
  if (fnc) fnc.cond--;
  this.scPop(this.inCallArgs ? null : spanLoc(colon, st0, this.prev));
  return this.mkCond(c, a, b, q);
};
P.binary = function (minPrec) {
  const st0 = this.tok;
  let l = this.cast();
  for (;;) {
    const t = this.tok;
    const pr = t.k === 'p' ? BINPREC[t.s] : undefined;
    if (!pr || pr < minPrec) return l;
    this.next();
    // la partie droite de && et || n'est pas toujours évaluée (pour les avertissements « non initialisé »)
    const sc = (t.s === '&&' || t.s === '||') && this.fn;
    if (sc) { this.fn.cond = (this.fn.cond || 0) + 1; this.scPush(); }
    const r = this.binary(pr + 1);
    if (sc) { this.fn.cond--; this.scPop(spanLoc(t, st0, this.prev)); }
    l = this.mkBinary(t.s, l, r, t);
  }
};
P.cast = function () {
  if (this.is('(') && this.isTypeStart(this.peek(1))) {
    const lp = this.next();
    const ty = this.typeName();
    this.expect(')');
    if (this.is('{')) return this.postfix(this.compoundLiteral(ty, lp));
    const e = this.cast();
    return this.mkCast(ty, e, lp);
  }
  return this.unary();
};
P.compoundLiteral = function (ty, lp) {
  const name = '(littéral composé)';
  if (!this.fn) {
    const sym = this.newSym({ name, type: ty, kind: 'global', tok: L(lp), static: true, anon: true, defined: true });
    const r = this.initializer(ty, { name, tok: L(lp) }, true);
    sym.type = r.type; sym.init = r.list; sym.initZero = r.zero;
    this.tu.globals.push(sym);
    return { op: 'var', type: sym.type, sym, loc: L(lp) };
  }
  const sym = this.newSym({ name, type: ty, kind: 'local', tok: L(lp), anon: true, hasInit: true, fnName: this.fn.name });
  this.fn.locals.push(sym);
  const r = this.initializer(ty, { name, tok: L(lp) }, false);
  sym.type = r.type;
  sym.uses = [1]; sym.refs = 1;
  return { op: 'cmplit', type: sym.type, sym, init: r.list, zero: r.zero, loc: L(lp) };
};
P.unary = function () {
  const t = this.tok;
  if (t.k === 'p') {
    switch (t.s) {
      case '+': case '-': {
        this.next();
        const e = this.needValue(this.rval(this.cast()));
        if (!isArith(e.type)) this.err(L(t), `L'opérateur unaire « ${t.s} » s'applique à un nombre, pas à ${ts(e.type)}.`, `wrong type argument to unary ${t.s === '-' ? 'minus' : 'plus'}`);
        const pt = this.promote(e.type);
        const c = this.conv(e, pt);
        if (c.op === 'num') {
          const v = t.s === '+' ? c.v : isFlt(pt) ? -c.v : CC.normInt(-CC.big(c.v), pt);
          return { op: 'num', type: pt, v, loc: L(t), negLit: t.s === '-' };
        }
        return { op: t.s === '-' ? 'neg' : 'pos', type: pt, e: c, loc: L(t) };
      }
      case '!': {
        this.next();
        const e = this.requireScalar(this.cast());
        return { op: 'not', type: this.T.int, e, loc: L(t) };
      }
      case '~': {
        this.next();
        const e = this.needValue(this.rval(this.cast()));
        if (!isInt(e.type)) this.err(L(t), `L'opérateur « ~ » (inversion des bits) ne s'applique qu'aux entiers, pas à ${ts(e.type)}.`, 'wrong type argument to bit-complement');
        const pt = this.promote(e.type);
        const c = this.conv(e, pt);
        if (c.op === 'num') return { op: 'num', type: pt, v: CC.normInt(~CC.big(c.v), pt), loc: L(t) };
        return { op: 'bnot', type: pt, e: c, loc: L(t) };
      }
      case '*': case '&': {
        this.next();
        const e = this.cast();
        const r = t.s === '*' ? this.mkDeref(e, t) : this.mkAddr(e, t);
        // plage de l'expression entière (« &loc », « *p++ ») pour l'affichage des avertissements
        if (r.loc && r.loc.line === t.line && r.loc.col === t.col && this.prev.line === t.line) r.loc = Object.assign({}, r.loc, { ecol: this.prev.ecol });
        return r;
      }
      case '&&': this.err(L(t), '« && » est le ET logique ; pour l\'adresse d\'une adresse, sépare : « & &x » n\'a pas de sens en C (on ne peut prendre l\'adresse que d\'une variable).', `expected expression before '&&' token`); break;
      case '++': case '--': {
        this.next();
        const e = this.unary();
        const n = this.mkIncDec(e, t.s === '++' ? 1 : -1, true, t);
        n.seqLoc = spanLoc(t, t, this.prev);
        return n;
      }
    }
  }
  if (t.k === 'id' && (t.s === 'sizeof' || t.s === '_Alignof' || t.s === '__alignof__')) {
    this.next();
    const isAlign = t.s !== 'sizeof';
    let ty, e = null;
    if (this.is('(') && this.isTypeStart(this.peek(1))) {
      this.next(); ty = this.typeName(); this.expect(')');
      if (this.is('{')) { e = this.postfix(this.compoundLiteral(ty, t)); ty = e.type; }
    } else {
      this.inSizeof = (this.inSizeof || 0) + 1;
      const est = this.tok;
      try { e = this.unary(); } finally { this.inSizeof--; }
      ty = e.type;
      if (e.op === 'var' && e.sym.kind === 'param' && e.sym.wasArray && !isAlign) {
        // gcc pointe le début de l'opérande (la parenthèse de « sizeof(tab) »)
        const sl = e.paren ? Object.assign(L(est), { ecol: est.col + 1 }) : e.loc;
        this.warn(sl, 'sizeof-array-argument', `Piège : « ${e.sym.name} » est un paramètre déclaré comme tableau, mais en C un tableau passé à une fonction devient un POINTEUR. sizeof(${e.sym.name}) donne donc la taille d'un pointeur (${this.M.ptr} octets), pas celle du tableau. Passe la taille en paramètre.`, `'sizeof' on array function parameter '${e.sym.name}' will return size of ${gt(e.type)}`);
        this.note(e.sym.declLoc || e.sym.tok, 'Déclaré ici.', 'declared here');
      }
    }
    return this.mkSizeof(ty, e, t, isAlign);
  }
  const st0 = this.tok;
  return this.postfix(this.primary(), st0);
};
P.mkSizeof = function (ty, e, t, isAlign) {
  const T = this.T;
  if (ty.k === 'func') { this.warn(L(t), 'pedantic', 'sizeof d\'une fonction n\'a pas de sens (gcc renvoie 1).', "invalid application of 'sizeof' to a function type"); return { op: 'num', type: T.size_t, v: 1, loc: L(t), isSizeof: true }; }
  if (isVoid(ty)) { this.warn(L(t), 'pedantic', 'sizeof(void) n\'a pas de sens (gcc renvoie 1).', "invalid application of 'sizeof' to a void type"); return { op: 'num', type: T.size_t, v: 1, loc: L(t), isSizeof: true }; }
  if (isAgg(ty) && !ty.complete) this.err(L(t), `sizeof impossible : ${ts(ty)} n'est pas (encore) défini, sa taille est inconnue.`, `invalid application of '${isAlign ? '__alignof__' : 'sizeof'}' to incomplete type '${CC.gccType(ty)}'`);
  if (ty.k === 'array' && ty.n == null && !ty.vla) this.err(L(t), 'sizeof d\'un tableau sans taille est impossible.', `invalid application of 'sizeof' to incomplete type '${CC.gccType(ty)}'`);
  if (isAlign) return { op: 'num', type: T.size_t, v: ty.align, loc: L(t) };
  if (ty.vm) return { op: 'vlasize', type: T.size_t, t: ty, e, loc: L(t) };
  return { op: 'num', type: T.size_t, v: ty.size, loc: L(t), isSizeof: true, sizeofOf: ty, sizeofExpr: e };
};
P.postfix = function (e, st0) {
  for (;;) {
    const t = this.tok;
    if (t.k !== 'p') return e;
    if (t.s === '[') {
      this.next();
      const idx = this.expr();
      if (!this.is(']')) this.err(L(this.tok), `Il manque le crochet fermant « ] » ${CC.tokDescFr(this.tok)}.`, `expected ']' ${CC.tokDescGcc(this.tok)}`);
      this.next();
      e = this.mkIndex(e, idx, t);
      continue;
    }
    if (t.s === '(') {
      e = this.mkCall(e, t);
      continue;
    }
    if (t.s === '.' || t.s === '->') {
      this.next();
      const nt = this.tok;
      if (!this.isIdent(nt)) this.err(L(nt), `Après « ${t.s} » il faut un nom de champ.`, `expected identifier ${CC.tokDescGcc(nt)}`);
      this.next();
      e = this.mkMember(e, nt, t.s === '->', t);
      continue;
    }
    if (t.s === '++' || t.s === '--') {
      this.next();
      e = this.mkIncDec(e, t.s === '++' ? 1 : -1, false, t);
      if (st0) e.seqLoc = spanLoc(t, st0, this.prev);
      continue;
    }
    return e;
  }
};
P.strLit = function () {
  const first = this.tok;
  const bytes = [];
  let text = '';
  let n = 0, last = first;
  while (this.tok.k === 'str') { const t = this.next(); last = t; n++; for (const b of t.bytes) bytes.push(b); text += (text ? ' ' : '') + t.s; }
  bytes.push(0);
  const node = this.mkStr(bytes, L(first), text);
  node.tokLoc = L(first);
  node.loc = Object.assign({}, node.loc, { ecol: last.line === first.line ? last.ecol : first.ecol });
  // colonne de chaque octet dans le source (pour situer « %d » comme gcc)
  if (n === 1) { const m = strColMap(first); if (m.length === bytes.length) node.cmap = m; }
  return node;
};
function strColMap(t) {
  const s = t.s, map = [];
  let i = s.indexOf('"') + 1;
  while (i < s.length - 1) {
    const col = t.col + i;
    if (s[i] === '\\') {
      const c = s[i + 1];
      let len = 2, nb = 1;
      if (c >= '0' && c <= '7') { while (len < 4 && s[i + len] >= '0' && s[i + len] <= '7') len++; }
      else if (c === 'x') { while (/[0-9a-fA-F]/.test(s[i + len] || '')) len++; }
      else if (c === 'u' || c === 'U') { len = c === 'u' ? 6 : 10; const cp = parseInt(s.slice(i + 2, i + len), 16) || 0; nb = cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4; }
      for (let k = 0; k < nb; k++) map.push(col);
      i += len;
    } else {
      const cp = s.codePointAt(i);
      const nb = cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
      for (let k = 0; k < nb; k++) map.push(col);
      i += cp > 0xffff ? 2 : 1;
    }
  }
  map.push(t.col + s.length - 1);
  return map;
}
P.mkStr = function (bytes, loc, text) {
  const key = bytes.join(',');
  let sid = this.tu.strMap.get(key);
  if (sid == null) { sid = this.tu.strings.length; this.tu.strings.push(bytes); this.tu.strMap.set(key, sid); }
  return { op: 'str', type: this.T.array(this.T.char, bytes.length), bytes, sid, loc, text };
};
P.primary = function () {
  const t = this.tok;
  const T = this.T;
  if (t.k === 'p' && t.s === '(') {
    this.next();
    if (this.is('{')) this.err(L(t), 'Les « expressions-instructions » ({ … }) de GNU ne sont pas prises en charge.', 'statement expressions are not supported');
    const e = this.expr();
    if (!this.is(')')) this.missing(')', `Il manque une parenthèse fermante « ) » ${CC.tokDescFr(this.tok)} (parenthèse ouverte ligne ${t.line}, colonne ${t.col}).`, `expected ')' ${CC.tokDescGcc(this.tok)}`);
    this.next();
    const pe = Object.assign({}, e, { paren: (e.paren || 0) + 1 });
    if (e.aggRoot && e.aggRoot.acc === e) e.aggRoot.acc = pe;
    if (e.seqLoc && e.seqLoc.rcol != null && t.line === e.seqLoc.line && this.prev.line === e.seqLoc.line) pe.seqLoc = Object.assign({}, e.seqLoc, { rcol: t.col, ecol: this.prev.ecol });
    return pe;
  }
  if (t.k === 'num') {
    this.next();
    const r = CC.parseNumber(t.s, L(t), this.M);
    return { op: 'num', type: T[r.kind], v: r.v, loc: L(t), lit: t.s };
  }
  if (t.k === 'chr') { this.next(); return { op: 'num', type: T.int, v: t.v, loc: L(t), lit: t.s, isChar: true }; }
  if (t.k === 'str') return this.strLit();
  if (t.k === 'id') {
    if (t.s === '__func__' || t.s === '__FUNCTION__') {
      this.next();
      const name = this.fn ? this.fn.name : '';
      const bytes = Array.from(name).map((c) => c.charCodeAt(0) & 255).concat([0]);
      return this.mkStr(bytes, L(t), JSON.stringify(name));
    }
    if (t.s === '__builtin_offsetof') {
      this.next(); this.expect('(');
      let ty = this.typeName();
      this.expect(',');
      let off = 0;
      for (;;) {
        const nt = this.next();
        const f = isAgg(ty) ? ty.fields.find((x) => x.name === nt.s) : null;
        if (!f) this.memberError(ty, nt);
        off += f.offset; ty = f.type;
        if (this.accept('.')) continue;
        if (this.accept('[')) { const i = Number(this.constExpr('offsetof')); this.expect(']'); off += i * ty.of.size; ty = ty.of; if (this.accept('.')) continue; }
        break;
      }
      this.expect(')');
      return { op: 'num', type: T.size_t, v: off, loc: L(t) };
    }
    if (t.s === '__builtin_nanf' || t.s === '__builtin_inff' || t.s === '__builtin_huge_val') {
      this.next(); this.expect('('); if (this.tok.k === 'str') this.next(); this.expect(')');
      return { op: 'num', type: t.s === '__builtin_huge_val' ? T.double : T.float, v: t.s === '__builtin_nanf' ? NaN : Infinity, loc: L(t) };
    }
    if (CC.KEYWORDS.has(t.s)) {
      if (this.isTypeStart(t)) this.err(L(t), `« ${t.s} » est un type : on ne peut pas l'utiliser comme une valeur ici. (Une déclaration ne peut pas apparaître au milieu d'une expression.)`, `expected expression before '${t.s}'`);
      this.err(L(t), `Le mot-clé « ${t.s} » ne peut pas apparaître ici (on attend une valeur).`, `expected expression before '${t.s}'`);
    }
    this.next();
    const ent = this.lookup(t.s);
    if (!ent) {
      if (this.is('(')) return this.implicitFunc(t);
      return this.undeclared(t);
    }
    if (ent.kind === 'typedef') this.err(L(t), `« ${t.s} » est un nom de type (typedef), pas une variable : il ne peut pas être utilisé comme valeur.`, `expected expression before '${t.s}'`);
    if (ent.kind === 'enum') return { op: 'num', type: T.int, v: ent.value, loc: L(t), enumName: t.s };
    const sym = ent.sym;
    const node = { op: 'var', type: sym.type, sym, loc: L(t) };
    sym.refs++;
    if (sym.kind === 'local' || sym.kind === 'param') {
      (sym.uses || (sym.uses = [])).push(node); node.stmtLoc = this.stmtLoc; if (this.curUses) this.curUses.push(node);
      // ordre d'apparition, et « toujours exécutée » (ni dans un if, une boucle, après un return possible…)
      node.seq = this.useSeq = (this.useSeq || 0) + 1;
      node.always = !!this.fn && !this.fn.cond && !this.fn.early;
      if (this.inSizeof) node.uneval = true;
      if (this.scStack && this.scStack.length) this.scStack[this.scStack.length - 1].push(node);
      if (this.fn && this.fn.loopStack) { node.loops = this.fn.loopStack.map((l) => l.id); if (this.fn.header) node.header = this.fn.header.id; }
    }
    return node;
  }
  if (t.k === 'eof') this.err(L(t), 'Le fichier se termine au milieu d\'une expression.', 'expected expression at end of input');
  let fr = `Il manque une valeur (variable, nombre, calcul…) ${CC.tokDescFr(t)}.`;
  const pv = this.prev;
  if (pv && pv.s === '=' && (t.s === '>' || t.s === '<')) fr = `« =${t.s} » n'existe pas en C : tu voulais sans doute « ${t.s}= ».`;
  else if (t.s === ')' && pv && pv.s === ',') fr = 'Virgule en trop avant « ) » : il manque un argument, ou il faut retirer la virgule.';
  else if (t.s === ';' && pv && pv.s === '=') fr = 'Rien après « = » : il manque la valeur à affecter.';
  else if (t.s === '}') fr = 'Instruction incomplète avant « } » (il manque peut-être une valeur ou un « ; »).';
  else if (t.s === '=' && pv && (pv.s === '!' || pv.s === '<' || pv.s === '>')) fr = `Espace en trop : écris « ${pv.s}= » collé, sans espace.`;
  this.err(L(t), fr, `expected expression ${CC.tokDescGcc(t)}`);
};
P.undeclared = function (t) {
  const name = t.s;
  const hdr = KNOWN_IN_HEADER[name];
  if (hdr) {
    this.enote(L(t), `« ${name} » est défini dans <${hdr}> : as-tu oublié « #include <${hdr}> » ?`, `'${name}' is defined in header '<${hdr}>'; did you forget to '#include <${hdr}>'?`);
    this.err(L(t), `« ${name} » n'est pas déclaré : il faut ajouter « #include <${hdr}> » en haut du fichier${name === 'NULL' ? ' (ou <stdio.h>, <stdlib.h>, <unistd.h>…, qui définissent aussi NULL)' : ''}.`, `'${name}' undeclared ${this.fn ? '(first use in this function)' : 'here (not in a function)'}`);
  }
  // constante ou type du système (SIGINT, O_RDONLY, sem_t…) : gcc ne cite pas l'en-tête, on le donne en français
  const W = CC.SYS_HEADER, sh = W && (W.names[name] || W.types[name]);
  if (sh) {
    if (this.fn) this.enote(L(t), '', 'each undeclared identifier is reported only once for each function it appears in');
    this.err(L(t), `« ${name} » n'est pas déclaré : il manque « #include <${sh}> » en haut du fichier.`, `'${name}' undeclared ${this.fn ? '(first use in this function)' : 'here (not in a function)'}`);
  }
  const sug = this.fuzzySuggest(name, 'name');
  let fr = `La variable « ${name} » n'est pas déclarée`;
  if (sug) fr += ` : faute de frappe ? Tu voulais sans doute « ${sug} » (attention aux majuscules)`;
  else if (this.fn) fr += ' dans cette fonction. Déclare-la avant de l\'utiliser (ex. « int ' + name + ' = 0; »), ou vérifie qu\'elle n\'est pas déclarée dans un autre bloc { } ou une autre fonction';
  fr += '.';
  if (this.fn) this.enote(L(t), '', 'each undeclared identifier is reported only once for each function it appears in');
  this.err(L(t), fr, `'${name}' undeclared ${this.fn ? '(first use in this function)' : 'here (not in a function)'}${sug ? `; did you mean '${sug}'?` : ''}`, sug ? { fixit: sug } : undefined);
};
P.implicitFunc = function (t) {
  const name = t.s;
  const lib = CC.LIB_INDEX && CC.LIB_INDEX[name];
  if (!this.fn) this.err(L(t), `« ${name} » n'est pas déclaré.`, `'${name}' undeclared here (not in a function)`);
  this.warn(L(t), 'implicit-function-declaration', lib
    ? `La fonction « ${name} » est utilisée sans être déclarée : il manque « #include <${lib.header}> » en haut du fichier. (Avec gcc 14 et plus, c'est même une erreur.)`
    : `La fonction « ${name} » n'est déclarée nulle part avant cet appel : faute de frappe, ou fonction définie APRÈS main sans prototype ? Déclare-la (prototype) avant de l'utiliser. (Avec gcc 14 et plus, c'est une erreur.)`,
  `implicit declaration of function '${name}'${!lib && this.suggestFunc(name) ? `; did you mean '${this.suggestFunc(name)}'?` : ''}`,
  !lib && this.suggestFunc(name) ? { fixit: this.suggestFunc(name) } : undefined);
  if (lib && lib.posix && !lib.builtin) { /* gcc ne connaît pas ces fonctions : il suppose int f() */ } else if (lib && lib.posix) {
    // exec*, _exit : gcc connaît leur prototype mais ne propose pas d'#include
    if (name !== 'fork') this.warn(L(t), 'builtin-declaration-mismatch', `(conséquence) gcc utilise quand même la vraie fonction « ${name} », mais il faut inclure <${lib.header}>.`, `incompatible implicit declaration of built-in function '${name}'`);
  } else if (lib) {
    // gcc propose d'ajouter l'#include juste après le dernier #include du fichier (avant cet appel)
    const incl = (this.o.inclLines || []).filter((x) => x.file === this.file && x.line < t.line).map((x) => x.line);
    const after = incl.length ? Math.max(...incl) : 0;
    this.note({ file: this.file, line: after + 1, col: 1 }, '', `include '<${lib.header}>' or provide a declaration of '${name}'`, { fixInsert: `#include <${lib.header}>`, fixAfter: after || null });
    // gcc connaît le vrai prototype (fonction « built-in »)
    const saveT = this.toks, saveP = this.p, savePrev = this.prev;
    this.injectHeaders([lib.header].filter((h) => !this.tu.usedHeaders.has(h)));
    this.toks = saveT; this.p = saveP; this.prev = savePrev;
    const ent = this.scopes[0].vars.get(name);
    if (ent && ent.kind === 'var') {
      const sym = ent.sym;
      const ftp = sym.type;
      const promoted = (pt) => (isInt(pt) && pt.size < 4) || (isFlt(pt) && pt.name === 'float');
      const mismatch = !(isInt(ftp.ret) && ftp.ret.name === 'int') || ftp.variadic || ftp.params.some((pp) => promoted(pp.type));
      if (mismatch && lib.builtin !== false) {
        this.warn(L(t), 'builtin-declaration-mismatch', `(conséquence) gcc utilise quand même la vraie fonction « ${name} », mais il faut inclure <${lib.header}>.`, `incompatible implicit declaration of built-in function '${name}'`);
        this.note(L(t), '', `include '<${lib.header}>' or provide a declaration of '${name}'`);
      }
      sym.refs++;
      return { op: 'var', type: sym.type, sym, loc: L(t) };
    }
  }
  const sym = this.newSym({ name, type: this.T.func(this.T.int, [], false, false), kind: 'func', tok: L(t), implicit: true });
  this.scopes[0].vars.set(name, { kind: 'var', sym });
  this.tu.syms.push(sym);
  sym.refs++;
  return { op: 'var', type: sym.type, sym, loc: L(t) };
};
P.suggestFunc = function (name) {
  return this.fuzzySuggest(name, 'func');
};
P.memberError = function (ty, nt, opTok) {
  if (!isAgg(ty)) this.err(L(nt), `On ne peut pas accéder à un champ « ${nt.s} » : ce n'est pas une structure.`, `request for member '${nt.s}' in something not a structure or union`);
  const sug = CC.suggest(nt.s, ty.fields.map((f) => f.name));
  // gcc : sans suggestion, le signe se place sur « . » ou « -> » ; avec, sur le nom du champ
  this.err(L(!sug && opTok ? opTok : nt), `${ts(ty)} n'a pas de champ « ${nt.s} »${sug ? ` : tu voulais sans doute « ${sug} »` : `. Ses champs sont : ${ty.fields.map((f) => f.name).join(', ') || '(aucun)'}`}.`, `'${CC.gccType(CC.unqual(ty))}' has no member named '${nt.s}'${sug ? `; did you mean '${sug}'?` : ''}`);
};

/* ---------- opérateurs ---------- */
P.mkDeref = function (e, t) {
  e = this.needValue(this.rval(e), 'la déréférencer');
  if (!isPtr(e.type)) {
    if (isInt(e.type) && e.op === 'var') this.err(L(t), `« *${e.sym.name} » : on ne peut déréférencer (« * ») qu'un pointeur, or « ${e.sym.name} » est un ${ts(e.type)}.`, `invalid type argument of unary '*' (have ${gt(e.type)})`);
    this.err(L(t), `On ne peut déréférencer (« * ») qu'un pointeur ; ici l'expression est de type ${ts(e.type)}.`, `invalid type argument of unary '*' (have ${gt(e.type)})`);
  }
  const to = e.type.to;
  if (isVoid(to)) this.err(L(t), 'On ne peut pas déréférencer un « void * » : le compilateur ne sait pas quel type lire. Convertis-le d\'abord, ex. « *(int *)p ».', "dereferencing 'void *' pointer");
  if (to.k === 'func') return e.op === 'addr' && e.fdecay ? e.e : { op: 'deref', type: to, e, loc: L(t) };
  return { op: 'deref', type: to, e, loc: L(t) };
};
P.mkAddr = function (e, t) {
  if (e.op === 'var' && e.sym.kind === 'func') return { op: 'addr', type: this.T.ptr(e.type), e, loc: L(t), fdecay: true };
  if (e.op === 'deref' && e.type.k === 'func') return this.rval(e);
  if (!isLvalue(e)) {
    let fr = `On ne peut prendre l'adresse (« & ») que d'une variable, d'une case de tableau ou d'un champ de structure, pas de ${e.op === 'num' ? 'la constante ' + exprName(e) : 'la valeur calculée « ' + exprName(e) + ' »'}.`;
    if (e.op === 'decay' || e.op === 'addr') fr = 'Adresse d\'une adresse : « &&x » ou « &tab » sur une valeur n\'a pas de sens ici.';
    this.err(L(t), fr, "lvalue required as unary '&' operand");
  }
  if (e.op === 'var' && e.sym.register) this.err(L(t), `On ne peut pas prendre l'adresse de la variable « register » « ${e.sym.name} ».`, `address of register variable '${e.sym.name}' requested`);
  this.markAddr(e);
  return { op: 'addr', type: this.T.ptr(e.type), e, loc: L(t) };
};
P.markAddr = function (e) {
  if (e.op === 'var') { e.sym.addrTaken = true; this.markSet(e.sym); }
  else if (e.aggRoot) this.markAddr(e.aggRoot);
  else if (e.op === 'member' && !e.arrow) this.markAddr(e.e);
  else if (e.op === 'deref' && e.e.op === 'decay') this.markAddr(e.e.e);
  else if (e.op === 'deref' && e.idx && e.idx.base.op === 'decay') this.markAddr(e.idx.base.e);
};
P.mkIndex = function (base, idx, t) {
  let b = this.rval(base, true), i = this.rval(idx);
  this.needValue(b); this.needValue(i);
  if (!isPtr(b.type) && isPtr(i.type)) { const x = b; b = i; i = x; }
  if (!isPtr(b.type)) {
    const nm = base.op === 'var' ? base.sym.name : null;
    this.err(L(t), `${nm ? `« ${nm} »` : 'Cette expression'} n'est ni un tableau ni un pointeur (c'est un ${ts(b.type)}) : on ne peut pas utiliser [ ] dessus.`, 'subscripted value is neither array nor pointer nor vector');
  }
  if (!isInt(i.type)) this.err(i.loc, `L'indice d'un tableau doit être un entier, pas ${ts(i.type)}.`, 'array subscript is not an integer');
  if (i.type.isChar && i.type.name === 'char' && i.op !== 'num') this.warn(i.loc, 'char-subscripts', 'L\'indice est un char : attention, un char peut être négatif (caractères accentués). Convertis en (unsigned char) si c\'est un caractère.', "array subscript has type 'char'");
  if (isVoid(b.type.to)) this.err(L(t), 'On ne peut pas indexer un « void * » : convertis-le d\'abord vers le bon type de pointeur.', "dereferencing 'void *' pointer");
  if (isAgg(b.type.to) && !b.type.to.complete) this.err(L(t), `${ts(b.type.to)} n'est pas défini : impossible d'accéder à ses cases.`, `invalid use of undefined type '${CC.gccType(b.type.to)}'`);
  // indice constant hors limites (conseil)
  const arr = base.type.k === 'array' ? base.type : null;
  const cv = this.tryConst(i);
  if (arr && arr.n != null && cv !== null && (cv < 0n || cv >= BigInt(arr.n)) && !this.sys) {
    this.hint(i.loc, `Indice ${cv} hors du tableau « ${exprName(base)} » qui a ${arr.n} case${arr.n > 1 ? 's' : ''} : les indices valides vont de 0 à ${arr.n - 1}. (gcc ne le signale pas sans optimisation, mais c'est un bug.)`);
  }
  const p = this.mkPtrAdd(b, i, '+', t);
  const d = { op: 'deref', type: b.type.to, e: p, loc: L(t), idx: { base: base.op === 'decay' ? base : base, index: idx } };
  d.loc = base.loc || L(t);
  d.bracketLoc = L(t);
  if (base.type.k === 'array') this.aggTrack(d, base, cv !== null ? Number(cv) : { any: true, text: exprName(idx) }, L(t), this.prev);
  return d;
};
P.mkPtrAdd = function (p, i, op, t) {
  const to = p.type.to;
  if (to.k === 'func' || isVoid(to)) this.warn(L(t), 'pedantic', `Arithmétique sur un pointeur ${isVoid(to) ? 'void *' : 'de fonction'} : extension de gcc (taille 1).`, `pointer of type '${isVoid(to) ? 'void *' : 'function'}' used in arithmetic`);
  if (isAgg(to) && !to.complete) this.err(L(t), `${ts(to)} n'est pas défini : on ne peut pas faire d'arithmétique sur ce pointeur.`, `invalid use of undefined type '${CC.gccType(to)}'`);
  const ii = this.conv(i, isInt(i.type) && i.type.size > 4 ? i.type : this.promote(i.type));
  return { op: 'padd', type: p.type, p, i: ii, neg: op === '-', loc: L(t) };
};
P.mkMember = function (base, nt, arrow, t) {
  let st;
  if (arrow) {
    const b = this.needValue(this.rval(base));
    if (!isPtr(b.type)) {
      if (isAgg(b.type)) this.err(L(t), `« ${exprName(base)} » est une structure, pas un pointeur : utilise un point, « ${exprName(base)}.${nt.s} », au lieu de « -> ».`, `invalid type argument of '->' (have ${gt(b.type)})`);
      this.err(L(t), `« -> » s'utilise sur un pointeur vers une structure ; ici c'est un ${ts(b.type)}.`, `invalid type argument of '->' (have ${gt(b.type)})`);
    }
    st = b.type.to;
    if (!isAgg(st)) this.err(L(t), `« ${exprName(base)} » pointe vers ${ts(st)}, qui n'est pas une structure : pas de champ « ${nt.s} ».`, `request for member '${nt.s}' in something not a structure or union`);
    if (!st.complete) this.err(L(t), `${ts(st)} est utilisé mais jamais défini (il manque « ${st.k} ${st.tag || ''} { … }; » ou le bon #include).`, `invalid use of undefined type '${CC.gccType(CC.unqual(st))}'`);
    const f = this.findField(st, nt, t);
    const d = { op: 'deref', type: st, e: b, loc: b.loc, arrowBase: true };
    return { op: 'member', type: this.fieldType(f, st), e: d, field: f, arrow: true, loc: L(t), nameLoc: L(nt) };
  }
  st = base.type;
  if (isPtr(st) && isAgg(st.to)) this.err(L(t), `« ${exprName(base)} » est un POINTEUR vers une structure : pour accéder au champ, écris « ${exprName(base)}->${nt.s} » (ou « (*${exprName(base)}).${nt.s} »).`, `'${exprName(base)}' is a pointer; did you mean to use '->'?`, { fixit: '->' });
  if (!isAgg(st)) this.err(L(t), `« ${exprName(base)} » est un ${ts(st)}, pas une structure : il n'a pas de champ « ${nt.s} ».`, `request for member '${nt.s}' in something not a structure or union`);
  if (!st.complete) this.err(L(t), `${ts(st)} n'est pas défini.`, `invalid use of undefined type '${CC.gccType(st)}'`);
  const f = this.findField(st, nt, t);
  const node = { op: 'member', type: this.fieldType(f, st), e: base, field: f, arrow: false, loc: L(t), nameLoc: L(nt) };
  this.aggTrack(node, base, { f: nt.s }, L(t), nt);
  return node;
};
P.findField = function (st, nt, opTok) {
  const f = st.fields.find((x) => x.name === nt.s);
  if (!f) this.memberError(st, nt, opTok);
  return f;
};
P.fieldType = function (f, st) { return st.cnst ? CC.qual(f.type, true) : f.type; };

P.checkModifiable = function (e, t, what) {
  // what : 'assignment' | 'increment' | 'decrement'
  const gw = what === 'assignment' ? 'assignment of' : what === 'increment' ? 'increment of' : 'decrement of';
  if (!isLvalue(e)) {
    if (e.op === 'num' || e.op === 'str') {
      this.err(L(t), what === 'assignment' ? `On ne peut pas affecter une valeur à ${e.op === 'num' ? 'la constante ' + exprName(e) : 'une chaîne'} : à gauche du « = » il faut une variable (ex. « x = ${exprName(e)}; »).` : `On ne peut pas modifier une constante avec ${what === 'increment' ? '++' : '--'}.`,
        what === 'assignment' ? 'lvalue required as left operand of assignment' : `lvalue required as ${what} operand`);
    }
    if (e.op === 'bin' && CMP.has(e.bop)) this.err(L(t), `À gauche du « = » il y a une comparaison : on ne peut rien y affecter.`, 'lvalue required as left operand of assignment');
    this.err(L(t), what === 'assignment' ? `À gauche du « = » il faut quelque chose qui désigne une case mémoire (variable, case de tableau, champ, *pointeur) ; « ${exprName(e)} » est une valeur calculée.` : `${what === 'increment' ? '++' : '--'} s'applique à une variable (ou case de tableau, champ…), pas à une valeur calculée.`,
      what === 'assignment' ? 'lvalue required as left operand of assignment' : `lvalue required as ${what} operand`);
  }
  if (e.type.k === 'array') this.err(L(t), e.type.of.isChar
    ? `On ne peut pas affecter un tableau de char avec « = ». Pour copier une chaîne, utilise strcpy(${exprName(e)}, …) (de <string.h>).`
    : 'On ne peut pas affecter un tableau entier avec « = » : copie-le case par case avec une boucle (ou memcpy).', 'assignment to expression with array type');
  if (e.type.k === 'func') this.err(L(t), 'On ne peut pas affecter une fonction.', 'lvalue required as left operand of assignment');
  if (e.type.cnst || (isAgg(e.type) && e.type.fields.some((f) => f.type.cnst))) {
    if (e.op === 'var') this.err(L(t), `« ${e.sym.name} » est déclaré « const » : sa valeur ne peut pas être modifiée.`, `${gw} read-only variable '${e.sym.name}'`);
    if (e.op === 'member') this.err(L(t), `Le champ « ${e.field.name} » est en lecture seule (const).`, `${gw} member '${e.field.name}' in read-only object`);
    this.err(L(t), `Cet emplacement est en lecture seule (const) : « ${exprName(e)} » ne peut pas être modifié${e.op === 'deref' ? ' à travers un pointeur vers const' : ''}.`, `${gw} read-only location '${exprName(e)}'`);
  }
};
P.unUse = function (e) {
  if (e.op === 'var' && e.sym.uses) {
    const i = e.sym.uses.lastIndexOf(e);
    if (i >= 0) { e.sym.uses.splice(i, 1); e.sym.refs--; }
  } else if (e.op === 'var') e.sym.refs--;
};
// fonctions de la bibliothèque dont gcc sait qu'elles n'écrivent pas dans les variables du programme
// (ou seulement dans le tableau passé en premier argument)
const NOCLOB_CALLS = new Set(['printf', 'puts', 'putchar', 'strlen', 'strcmp', 'strncmp', 'abs', 'labs', 'llabs', 'fabs', 'sqrt', 'pow', 'exp', 'log', 'log10', 'sin', 'cos', 'tan', 'floor', 'ceil', 'round', 'fmod', 'atoi', 'atol', 'atof', 'toupper', 'tolower', 'isdigit', 'isalpha', 'isspace', 'isupper', 'islower', 'isalnum', 'ispunct', 'strcpy', 'strncpy', 'strcat', 'strncat', 'memcpy', 'memset', 'memmove', 'strchr', 'strrchr', 'strstr', 'memcmp']);
P.mkAssign = function (l, r, t) {
  this.checkModifiable(l, t, 'assignment');
  if (l.op === 'var') { this.unUse(l); this.markSet(l.sym); }
  // « q = p; » (copie d'une structure entière) : gcc signale p s'il n'a jamais reçu de valeur
  if (l.op === 'var' && r.op === 'var' && isAgg(r.type) && r.sym.kind === 'local') {
    const lc = Object.assign({}, L(t));
    if (l.loc.line === lc.line && r.loc.line === lc.line) { lc.rcol = l.loc.col; lc.ecol = r.loc.ecol || r.loc.col + r.sym.name.length; }
    r.wholeRead = lc;
  }
  if (l.aggRoot) { this.unUse(l.aggRoot); this.markSet(l.aggRoot.sym, false, l.aggPath); }
  else if (l.op === 'member' && !l.arrow) { let b = l.e; while (b.op === 'member' && !b.arrow) b = b.e; if (b.op === 'var') { this.unUse(b); this.markSet(b.sym); } }
  // « tab[i] = x » (ou « m[i][j] = x ») sur un tableau local : gcc le compte comme une écriture, pas une lecture
  if (l.op === 'deref' && l.idx) {
    let b = l.idx.base;
    while (b.op === 'deref' && b.idx && b.type.k === 'array') b = b.idx.base;
    if (b.op === 'decay') b = b.e;
    if (b.op === 'var' && b.type.k === 'array' && !l.aggRoot) { this.unUse(b); this.markSet(b.sym); }
  }
  const lt = CC.unqual(l.type);
  const rv = this.convAssign(lt, r, { kind: 'assign', loc: L(t) });
  // « m = t[0]; » (case lue telle quelle) : gcc situe la lecture fautive sur l'affectation
  if (rv === r && r.aggRoot && !r.directLoc) {
    const lc = Object.assign({}, L(t)), lstart = l.op === 'var' ? l.loc : null;
    if (lstart && lstart.line === lc.line && r.accLoc && r.accLoc.line === lc.line) { lc.rcol = lstart.col; lc.ecol = r.accLoc.ecol; }
    r.directLoc = lc;
  }
  return { op: 'assign', type: lt, l, r: rv, loc: L(t) };
};
P.mkOpAssign = function (op, l, r, t) {
  this.checkModifiable(l, t, 'assignment');
  if (l.op === 'var' && !l.sym.set && !l.sym.hasInit && !l.sym.rmwFirst) l.sym.rmwFirst = l;
  if (l.op === 'var') this.markSet(l.sym);
  if (l.aggRoot) this.markSet(l.aggRoot.sym, true, l.aggPath);
  const rv = this.needValue(this.rval(r));
  const lt = CC.unqual(l.type);
  if (isPtr(lt) && (op === '+' || op === '-')) {
    if (!isInt(rv.type)) this.err(L(t), `« ${op}= » sur un pointeur demande un entier à droite.`, `invalid operands to binary ${op} (have ${gt(lt)} and ${gt(rv.type)})`);
    return { op: 'opassign', bop: op, type: lt, l, r: this.conv(rv, this.promote(rv.type)), ptr: true, loc: L(t) };
  }
  if (!isArith(lt) || !isArith(rv.type)) this.err(L(t), `Opérandes invalides pour « ${op}= » (${ts(lt)} et ${ts(rv.type)}).`, `invalid operands to binary ${op} (have ${gt(lt)} and ${gt(rv.type)})`);
  if ((op === '%' || op === '<<' || op === '>>' || op === '&' || op === '|' || op === '^') && (!isInt(lt) || !isInt(rv.type))) {
    this.err(L(t), op === '%' ? 'L\'opérateur % (reste) ne s\'utilise qu\'avec des entiers. Pour des réels, utilise fmod() de <math.h>.' : `L'opérateur « ${op} » ne s'utilise qu'avec des entiers.`, `invalid operands to binary ${op} (have ${gt(lt)} and ${gt(rv.type)})`);
  }
  const ct = op === '<<' || op === '>>' ? this.promote(lt) : this.arithConv(lt, rv.type);
  const rr = this.conv(rv, op === '<<' || op === '>>' ? this.promote(rv.type) : ct);
  if ((op === '/' || op === '%') && isInt(ct) && rr.op === 'num' && Number(rr.v) === 0) this.warn(L(t), 'div-by-zero', 'Division par zéro !', 'division by zero');
  return { op: 'opassign', bop: op, type: lt, l, r: rr, ct, loc: L(t) };
};
P.mkIncDec = function (e, delta, pre, t) {
  const what = delta > 0 ? 'increment' : 'decrement';
  this.checkModifiable(e, t, what);
  if (!isScalar(e.type)) this.err(L(t), `${delta > 0 ? '++' : '--'} ne s'applique qu'à un nombre ou un pointeur, pas à ${ts(e.type)}.`, `wrong type argument to ${what}`);
  if (isPtr(e.type) && isAgg(e.type.to) && !e.type.to.complete) this.err(L(t), `${ts(e.type.to)} n'est pas défini.`, `invalid use of undefined type '${CC.gccType(e.type.to)}'`);
  // « b++ » sur une variable jamais initialisée : lecture d'une valeur indéterminée
  if (e.op === 'var' && !e.sym.set && !e.sym.hasInit && !e.sym.rmwFirst) e.sym.rmwFirst = e;
  if (e.op === 'var') this.markSet(e.sym, true);
  if (e.aggRoot) this.markSet(e.aggRoot.sym, true, e.aggPath);
  return { op: 'incdec', type: CC.unqual(e.type), e, delta, pre, loc: L(t) };
};
P.mkCast = function (ty, e, lp) {
  e = this.rval(e);
  const T = this.T;
  if (isVoid(ty)) return { op: 'conv', type: T.void, e, explicit: true, loc: L(lp), toVoid: true };
  this.needValue(e);
  if (isAgg(ty)) {
    if (isAgg(e.type) && CC.sameType(CC.unqual(e.type), CC.unqual(ty))) return e;
    this.err(L(lp), `On ne peut pas convertir (caster) une valeur en ${ts(ty)} : les conversions se font seulement entre nombres et pointeurs.`, 'conversion to non-scalar type requested');
  }
  if (ty.k === 'array') this.err(L(lp), 'On ne peut pas convertir en type tableau.', 'cast specifies array type');
  if (ty.k === 'func') this.err(L(lp), 'On ne peut pas convertir en type fonction.', 'cast specifies function type');
  if (isAgg(e.type)) this.err(L(lp), `Une structure ne peut pas être convertie en ${ts(ty)}.`, isFlt(ty) ? 'aggregate value used where a floating-point was expected' : 'aggregate value used where an integer was expected');
  if (isPtr(ty) && isFlt(e.type)) this.err(L(lp), 'On ne peut pas convertir un nombre réel en pointeur.', 'cannot convert to a pointer type');
  if (isFlt(ty) && isPtr(e.type)) this.err(L(lp), 'On ne peut pas convertir un pointeur en nombre réel.', 'pointer value used where a floating-point was expected');
  if (isInt(ty) && isPtr(e.type) && ty.size !== this.M.ptr && !ty.isBool) this.warn(L(lp), 'pointer-to-int-cast', `Conversion d'un pointeur (${this.M.ptr} octets) en ${ts(ty)} (${ty.size} octets) : une partie de l'adresse est perdue !`, 'cast from pointer to integer of different size');
  if (isPtr(ty) && isInt(e.type) && e.type.size !== this.M.ptr && e.op !== 'num') this.warn(L(lp), 'int-to-pointer-cast', `Conversion d'un entier de ${e.type.size} octets en pointeur (${this.M.ptr} octets).`, 'cast to pointer from integer of different size');
  const c = this.conv(e, CC.unqual(ty), true);
  if (c.op === 'num') return Object.assign({}, c, { type: CC.unqual(ty), castLit: true, nullConst: isPtr(ty) && isNullConst(e) });
  return c;
};

P.mkBinary = function (op, l, r, t) {
  if (op === '&&' || op === '||') {
    const a = this.requireScalar(l), b = this.requireScalar(r);
    if (op === '||' && ((a.op === 'land' && !a.paren) || (b.op === 'land' && !b.paren))) this.warn(L(t), 'parentheses', 'Mélange de && et || sans parenthèses : && est prioritaire sur ||. Ajoute des parenthèses pour rendre l\'intention claire.', "suggest parentheses around '&&' within '||'");
    this.checkConstCond(a, op); this.checkConstCond(b, op);
    const node = { op: op === '&&' ? 'land' : 'lor', type: this.T.int, l: a, r: b, loc: L(t) };
    const ca = this.tryConst(a), cb = this.tryConst(b);
    if (ca !== null && cb !== null) return { op: 'num', type: this.T.int, v: op === '&&' ? ((ca !== 0n && cb !== 0n) ? 1 : 0) : ((ca !== 0n || cb !== 0n) ? 1 : 0), loc: L(t), folded: node };
    return node;
  }
  let a = this.needValue(this.rval(l)), b = this.needValue(this.rval(r));
  const at = a.type, bt = b.type;
  const bad = (extra) => this.err(L(t), `Opérandes invalides pour « ${op} » : ${ts(at)} ${op} ${ts(bt)}.${extra ? ' ' + extra : ''}`, `invalid operands to binary ${op} (have ${gt(at)} and ${gt(bt)})`);
  if (isAgg(at) || isAgg(bt)) bad(CMP.has(op) ? 'On ne peut pas comparer deux structures directement : compare leurs champs un par un.' : 'Les opérateurs ne s\'appliquent pas aux structures entières.');
  if (CMP.has(op)) return this.mkCompare(op, a, b, t, l, r);
  if (op === '+' || op === '-') {
    if (isArith(at) && isArith(bt)) return this.mkArith(op, a, b, t);
    if (isPtr(at) && isInt(bt)) return this.mkPtrAdd(a, b, op, t);
    if (op === '+' && isInt(at) && isPtr(bt)) return this.mkPtrAdd(b, a, '+', t);
    if (op === '-' && isPtr(at) && isPtr(bt)) {
      if (!CC.sameType(CC.unqual(at.to), CC.unqual(bt.to))) bad('On ne peut soustraire que deux pointeurs du même type.');
      if (isAgg(at.to) && !at.to.complete) this.err(L(t), `${ts(at.to)} n'est pas défini.`, `invalid use of undefined type '${CC.gccType(at.to)}'`);
      return { op: 'pdiff', type: this.T.ptrdiff_t, l: a, r: b, loc: L(t) };
    }
    if (op === '+' && isPtr(at) && isPtr(bt)) bad('On ne peut pas additionner deux pointeurs (une adresse + une adresse n\'a pas de sens). On peut ajouter un entier à un pointeur, ou soustraire deux pointeurs.');
    if (isPtr(at) && isFlt(bt)) bad('On ne peut ajouter à un pointeur qu\'un nombre ENTIER de cases.');
    bad();
  }
  if (op === '<<' || op === '>>') {
    if (!isInt(at) || !isInt(bt)) bad('Les décalages de bits ne s\'appliquent qu\'aux entiers.');
    const pt = this.promote(at);
    const aa = this.conv(a, pt), bb = this.conv(b, this.promote(bt));
    const cb = this.tryConst(bb);
    if (cb !== null) {
      if (cb < 0n) this.warn(L(t), 'shift-count-negative', 'Décalage d\'un nombre négatif de bits : comportement indéfini.', `${op === '<<' ? 'left' : 'right'} shift count is negative`);
      else if (cb >= BigInt(pt.size * 8)) this.warn(L(t), 'shift-count-overflow', `Décalage de ${cb} bits alors que ${ts(pt)} n'en a que ${pt.size * 8} : comportement indéfini.`, `${op === '<<' ? 'left' : 'right'} shift count >= width of type`);
    }
    return this.fold({ op: 'bin', bop: op, type: pt, l: aa, r: bb, loc: L(t) });
  }
  if (op === '&' || op === '|' || op === '^') {
    if (!isInt(at) || !isInt(bt)) bad(op === '&' || op === '|' ? `Pour un ET/OU logique, utilise « ${op}${op} » (et pas « ${op} », qui travaille bit à bit sur des entiers).` : 'Les opérateurs bit à bit ne s\'appliquent qu\'aux entiers.');
    for (const x of [l, r]) if (x.op === 'bin' && CMP.has(x.bop) && !x.paren) {
      this.warn(L(t), 'parentheses', `Attention aux priorités : « ${op} » est MOINS prioritaire que « ${x.bop} ». « a ${op} b ${x.bop} c » se lit « a ${op} (b ${x.bop} c) ». Ajoute des parenthèses : (a ${op} b) ${x.bop} c.`, `suggest parentheses around comparison in operand of '${op}'`);
      break;
    }
    return this.mkArith(op, a, b, t);
  }
  // * / %
  if (!isArith(at) || !isArith(bt)) bad(isPtr(at) || isPtr(bt) ? 'On ne peut pas multiplier ou diviser un pointeur (une adresse). Pour la valeur pointée, utilise « * » devant (ex. *p).' : '');
  if (op === '%' && (!isInt(at) || !isInt(bt))) bad('L\'opérateur % (reste de la division entière) ne fonctionne qu\'avec des entiers. Pour des réels, utilise fmod() de <math.h>.');
  return this.mkArith(op, a, b, t);
};
P.mkArith = function (op, a, b, t) {
  const ct = this.arithConv(a.type, b.type);
  const aa = this.conv(a, ct), bb = this.conv(b, ct);
  if ((op === '/' || op === '%') && isInt(ct)) {
    const cb = this.tryConst(bb);
    if (cb === 0n) this.warn(L(t), 'div-by-zero', `Division par zéro : « ${op} 0 » est interdit (le programme plantera avec « Floating point exception »).`, 'division by zero');
  }
  return this.fold({ op: 'bin', bop: op, type: ct, l: aa, r: bb, loc: L(t) });
};
P.fold = function (n) {
  const v = this.tryConst(n);
  if (v === null || isFlt(n.type)) {
    if (isFlt(n.type) && n.l && n.l.op === 'num' && n.r && n.r.op === 'num') {
      const fv = this.evalConstF(n);
      if (fv !== null) return { op: 'num', type: n.type, v: fv, loc: n.loc, folded: n };
    }
    return n;
  }
  return { op: 'num', type: n.type, v: CC.canon(v), loc: n.loc, folded: n };
};
P.mkCompare = function (op, a, b, t, lraw, rraw) {
  const T = this.T;
  const at = a.type, bt = b.type;
  // chaînes comparées avec ==
  if ((op === '==' || op === '!=') && ((a.op === 'decay' && a.e.op === 'str') || (b.op === 'decay' && b.e.op === 'str'))) {
    const other = a.op === 'decay' && a.e.op === 'str' ? b : a;
    if (isPtr(other.type)) this.warn(L(t), 'address', `Comparer des chaînes avec « ${op} » compare leurs ADRESSES, pas leur contenu. Utilise strcmp(${exprName(other)}, ${(a.op === 'decay' && a.e.op === 'str' ? a : b).e.text}) ${op} 0 (de <string.h>).`, 'comparison with string literal results in unspecified behavior');
    else if (isInt(other.type)) this.hint(L(t), `Pour comparer un caractère, utilise des apostrophes simples : 'a' est un caractère, "a" est une chaîne.`);
  }
  if (lraw.op === 'bin' && CMP.has(lraw.bop) && !lraw.paren && !(lraw.bop === '==' || lraw.bop === '!=') && !(op === '==' || op === '!=')) {
    this.warn(L(t), 'parentheses', `« a ${lraw.bop} b ${op} c » n'a PAS le sens mathématique en C : (a ${lraw.bop} b) vaut 0 ou 1, puis ce 0 ou 1 est comparé à c. Écris « a ${lraw.bop} b && b ${op} c ».`, `comparisons like 'X${lraw.bop}Y${op}Z' do not have their mathematical meaning`);
  }
  if ((op === '==' || op === '!=') && lraw.op === 'not' && !lraw.paren) this.warn(lraw.loc, 'logical-not-parentheses', `« !a ${op} b » se lit « (!a) ${op} b ». Tu voulais sans doute « !(a ${op} b) » ou « a ${op === '==' ? '!=' : '=='} b ».`, 'logical not is only applied to the left hand side of comparison');
  if (isArith(at) && isArith(bt)) {
    const ct = this.arithConv(at, bt);
    if (isInt(at) && isInt(bt)) this.checkSignCompare(op, a, b, ct, t);
    if (isFlt(ct) && (op === '==' || op === '!=') && !this.sys) {
      if ((a.op !== 'num' || b.op !== 'num') && ((a.op === 'num' && a.v !== Math.trunc(a.v)) || (b.op === 'num' && b.v !== Math.trunc(b.v)))) {
        this.hint(L(t), 'Comparer des réels avec « == » est risqué : 0.1 + 0.2 n\'est pas exactement 0.3 en binaire. Compare plutôt l\'écart : fabs(a - b) < 1e-9.');
      }
    }
    const n = { op: 'bin', bop: op, type: T.int, l: this.conv(a, ct), r: this.conv(b, ct), ct, loc: L(t) };
    return this.fold(n);
  }
  if (isPtr(at) && isPtr(bt)) {
    const okv = isVoid(at.to) || isVoid(bt.to);
    if (!CC.sameType(CC.unqual(at.to), CC.unqual(bt.to)) && !(okv && at.to.k !== 'func' && bt.to.k !== 'func') && !isNullConst(a) && !isNullConst(b)) {
      this.warn(L(t), 'incompatible-pointer-types', `Comparaison de pointeurs de types différents (${ts(at)} et ${ts(bt)}).`, 'comparison of distinct pointer types lacks a cast');
    }
    return { op: 'pcmp', bop: op, type: T.int, l: a, r: b, loc: L(t) };
  }
  if (isPtr(at) && isInt(bt) || isInt(at) && isPtr(bt)) {
    const pi = isPtr(at) ? b : a;
    if (isNullConst(pi)) {
      if (op !== '==' && op !== '!=') this.warn(L(t), 'pedantic', 'Comparaison d\'ordre (<, >) entre un pointeur et 0.', 'ordered comparison of pointer with integer zero');
    } else {
      this.warn(L(t), 'excess', `Comparaison entre un pointeur et un entier (${ts(at)} et ${ts(bt)}) : est-ce bien voulu ? ${isPtr(at) && at.to.isChar && pi.isChar ? `Pour comparer le caractère pointé, écris *${exprName(a)} ${op} ${pi.lit}.` : ''}`, 'comparison between pointer and integer');
    }
    const pa = isPtr(at) ? a : this.conv(a, bt, true), pb = isPtr(bt) ? b : this.conv(b, at, true);
    return { op: 'pcmp', bop: op, type: T.int, l: pa, r: pb, loc: L(t) };
  }
  this.err(L(t), `On ne peut pas comparer ${ts(at)} et ${ts(bt)}.`, `invalid operands to binary ${op} (have ${gt(at)} and ${gt(bt)})`);
};
P.checkSignCompare = function (op, a, b, ct, t) {
  // char / short comparé à une constante : si le résultat est le même pour toutes les valeurs possibles
  // du type, gcc prévient (-Wtype-limits, avec -Wextra)
  const always = (x, c, o) => {
    const ty = x.type;
    if (!isInt(ty) || ty.size >= 4 || ty.isBool || x.op === 'num') return null;
    const cv = this.tryConst(c);
    if (cv === null) return null;
    const bits = BigInt(ty.size * 8);
    const lo = ty.signed ? -(1n << (bits - 1n)) : 0n, hi = ty.signed ? (1n << (bits - 1n)) - 1n : (1n << bits) - 1n;
    let res = null;
    if (o === '<') res = hi < cv ? true : lo >= cv ? false : null;
    else if (o === '<=') res = hi <= cv ? true : lo > cv ? false : null;
    else if (o === '>') res = lo > cv ? true : hi <= cv ? false : null;
    else if (o === '>=') res = lo >= cv ? true : hi < cv ? false : null;
    else if (o === '==') res = cv < lo || cv > hi ? false : null;
    else if (o === '!=') res = cv < lo || cv > hi ? true : null;
    return res === null ? null : { res, cv, lo, hi };
  };
  const flip = { '<': '>', '<=': '>=', '>': '<', '>=': '<=', '==': '==', '!=': '!=' };
  for (const [x, c, o] of [[a, b, op], [b, a, flip[op]]]) {
    const r = always(x, c, o);
    if (!r) continue;
    const loop = r.res && (o === '<' || o === '<=' || o === '!=');
    this.warn(L(t), 'type-limits', `« ${exprName(x)} » est un ${ts(x.type)} : ses valeurs vont de ${r.lo} à ${r.hi}. Comparé à ${r.cv}, le résultat est donc TOUJOURS ${r.res ? 'vrai' : 'faux'}${loop ? ' : une boucle avec cette condition ne s\'arrête jamais' : ''}. Utilise un int pour ce genre de compteur.`, `comparison is always ${r.res ? 'true' : 'false'} due to limited range of data type`);
    return;
  }
  const at = this.promote(a.type), bt = this.promote(b.type);
  // comparaison toujours vraie/fausse avec un non signé
  const isU = (x) => !x.signed;
  const cz = (x) => { const v = this.tryConst(x); return v === 0n; };
  if (isU(at) && cz(b) && (op === '>=' || op === '<')) this.warn(L(t), 'type-limits', `« ${exprName(a)} » est non signé (${ts(a.type)}) : il est toujours ≥ 0, donc « ${op} 0 » est toujours ${op === '>=' ? 'vrai' : 'faux'}. Attention aux boucles qui descendent avec un size_t/unsigned : elles ne s'arrêtent jamais !`, `comparison of unsigned expression in '${op} 0' is always ${op === '>=' ? 'true' : 'false'}`);
  if (isU(bt) && cz(a) && (op === '<=' || op === '>')) this.warn(L(t), 'type-limits', `« ${exprName(b)} » est non signé : « 0 ${op} … » est toujours ${op === '<=' ? 'vrai' : 'faux'}.`, `comparison of unsigned expression in '${op === '<=' ? '>= 0' : '< 0'}' is always ${op === '<=' ? 'true' : 'false'}`);
  if (at.signed === bt.signed || !isInt(ct) || ct.signed) return;
  const s = at.signed ? a : b;
  const sv = this.tryConst(s);
  if (sv !== null && sv >= 0n) return;
  // un entier signé plus petit converti dans un non signé plus grand : gcc ne prévient pas si le signé est promu sans perte
  if (s.op === 'conv' && !s.e.type.signed) return;
  this.warn(L(t), 'sign-compare', `Comparaison entre un entier signé et un entier non signé (${ts(a.type)} et ${ts(b.type)}) : si le signé est négatif, il devient un très grand nombre positif et la comparaison est fausse ! ${(b.op === 'call' && b.name === 'strlen') || (a.op === 'call' && a.name === 'strlen') ? 'strlen renvoie un size_t (non signé) : déclare ton compteur en size_t, ou calcule la longueur une fois dans un int.' : ''}`, `comparison of integer expressions of different signedness: ${gt(a.type)} and ${gt(b.type)}`);
};
P.checkConstCond = function (e, op) { void e; void op; };
P.mkCond = function (c, a, b, q) {
  const T = this.T;
  c = this.requireScalar(c);
  a = this.rval(a); b = this.rval(b);
  const at = a.type, bt = b.type;
  let ty;
  if (isArith(at) && isArith(bt)) { ty = this.arithConv(at, bt); a = this.conv(a, ty); b = this.conv(b, ty); }
  else if (isVoid(at) && isVoid(bt)) ty = T.void;
  else if (isAgg(at) && isAgg(bt) && CC.sameType(CC.unqual(at), CC.unqual(bt))) ty = CC.unqual(at);
  else if (isPtr(at) && isPtr(bt)) {
    if (CC.sameType(CC.unqual(at.to), CC.unqual(bt.to))) ty = (at.to.cnst || bt.to.cnst) ? T.ptr(CC.qual(at.to, true)) : at;
    else if (isNullConst(a)) ty = bt;
    else if (isNullConst(b)) ty = at;
    else if (isVoid(at.to) || isVoid(bt.to)) ty = T.voidp;
    else { this.warn(L(q), 'incompatible-pointer-types', `Les deux branches du « ? : » sont des pointeurs de types différents (${ts(at)} et ${ts(bt)}).`, 'pointer type mismatch in conditional expression'); ty = T.voidp; }
  } else if (isPtr(at) && isInt(bt)) { if (!isNullConst(b)) this.warn(L(q), 'int-conversion', 'Une branche du « ? : » est un pointeur et l\'autre un entier.', 'pointer/integer type mismatch in conditional expression'); ty = at; b = this.conv(b, at, true); }
  else if (isInt(at) && isPtr(bt)) { if (!isNullConst(a)) this.warn(L(q), 'int-conversion', 'Une branche du « ? : » est un pointeur et l\'autre un entier.', 'pointer/integer type mismatch in conditional expression'); ty = bt; a = this.conv(a, bt, true); }
  else this.err(L(q), `Les deux branches du « ? : » ont des types incompatibles (${ts(at)} et ${ts(bt)}).`, 'type mismatch in conditional expression');
  const cv = this.tryConst(c);
  if (cv !== null && a.op === 'num' && b.op === 'num') return Object.assign({}, cv !== 0n ? a : b, { loc: L(q), folded: true });
  return { op: 'cond', type: ty, c, a, b, loc: L(q) };
};

/* ---------- conversions d'affectation ---------- */
// ctx : { kind: 'assign'|'init'|'return'|'arg', loc, fname, argn, param }
P.convAssign = function (dt, src, ctx) {
  const T = this.T;
  let e = this.rval(src);
  const st = e.type;
  const loc = (ctx.kind === 'arg' || ctx.kind === 'init' || ctx.kind === 'return') ? e.loc : ctx.loc;
  if (isVoid(st)) this.err(e.loc, `Cette valeur n'existe pas : ${e.op === 'call' ? `la fonction « ${e.name} » est void, elle ne renvoie rien` : 'l\'expression est de type void'}.`, 'void value not ignored as it ought to be');
  const d = CC.unqual(dt);
  const K = ctx.kind;
  const desc = () => K === 'assign' ? `assignment to ${gt(d)} from ${gt(st)}` : K === 'init' ? `initialization of ${gt(d)} from ${gt(st)}`
    : K === 'return' ? `returning ${gt(st)} from a function with return type ${gt(d)}` : `passing argument ${ctx.argn} of '${ctx.fname}'`;
  const frWhere = K === 'assign' ? 'Dans cette affectation' : K === 'init' ? 'Dans cette initialisation' : K === 'return' ? `Dans ce return (la fonction renvoie ${ts(d)})` : `Argument ${ctx.argn} de « ${ctx.fname} »`;
  const argNote = (forErr) => { if (K === 'arg' && ctx.param) this[forErr ? 'enote' : 'note']((ctx.param.sym && ctx.param.sym.declLoc) || ctx.param.tok, `Le paramètre attend ${ts(d)}, tu donnes ${ts(st)}.`, `expected ${gt(d)} but argument is of type ${gt(st)}`); };
  // argument : gcc souligne tout l'argument et écrit son type dessous
  let wl = loc, wx;
  if ((K === 'arg' || K === 'return') && ctx.span && ctx.span.line === loc.line && ctx.span.eline === loc.line) {
    wl = Object.assign({}, loc, { rcol: ctx.span.col, ecol: ctx.span.ecol });
    if (K === 'arg') wx = { labels: [{ line: loc.line, col: loc.col, text: gt(st).replace(/^'|'$/g, '') }] };
  }
  // initialisation : gcc pointe le premier mot (token) de la valeur
  if (K === 'init' && ctx.start) wl = ctx.start;
  const warnA = (flag, fr, g) => this.warn(wl, flag, fr, g, wx);
  const incompatErr = () => {
    const g = K === 'assign' ? `incompatible types when assigning to type ${gt(d)} from type ${gt(st)}` : K === 'init' ? `incompatible types when initializing type ${gt(d)} using type ${gt(st)}`
      : K === 'return' ? `incompatible types when returning type ${gt(st)} but ${gt(d)} was expected` : `incompatible type for argument ${ctx.argn} of '${ctx.fname}'`;
    argNote(true);
    this.err(loc, `${frWhere} : types incompatibles, on attend ${ts(d)} mais la valeur est de type ${ts(st)}.`, g);
  };
  if (isArith(d)) {
    if (isArith(st)) {
      this.checkOverflow(d, e, loc);
      if (isInt(d) && isFlt(st) && !d.isBool && e.op === 'num' && e.v !== Math.trunc(e.v) && !this.sys) this.hint(loc, `${frWhere} : la valeur ${e.v} est convertie en entier, la partie décimale est perdue (→ ${Math.trunc(e.v)}).`);
      if (isFlt(d) && e.op === 'bin' && e.bop === '/' && isInt(e.type) && !this.sys) this.hint(e.loc, `Division ENTIÈRE : ${exprName(e.l)} / ${exprName(e.r)} est calculé avec des entiers (le résultat est tronqué) AVANT d'être converti en ${ts(d)}. Pour une division réelle, écris par exemple ${e.l.op === 'num' ? e.l.v + '.0' : '(double)' + exprName(e.l)} / ${exprName(e.r)}.`);
      if (isFlt(d) && e.op === 'num' && e.folded && e.folded.bop === '/' && isInt(e.type) && !this.sys) this.hint(e.loc, `Division ENTIÈRE entre constantes entières : le résultat est ${e.v} (tronqué). Écris ${e.folded.l.v}.0 / ${e.folded.r.v} pour obtenir ${Number(e.folded.l.v) / Number(e.folded.r.v)}.`);
      return this.conv(e, d);
    }
    if (isPtr(st)) {
      if (d.isBool) return this.conv(e, d, true);
      if (isFlt(d)) incompatErr();
      if (K === 'arg') { warnA('int-conversion', `${frWhere} : la fonction attend un nombre (${ts(d)}) et tu lui donnes un pointeur (${ts(st)}).${st.to.isChar && d.isChar ? ` Pour un caractère, utilise des apostrophes : 'x' et non "x".` : ''}`, `${desc()} makes integer from pointer without a cast`); argNote(); }
      else warnA('int-conversion', `${frWhere} : un pointeur (adresse, ${ts(st)}) est rangé dans un nombre (${ts(d)}).${st.to.isChar && d.isChar ? ` Pour un caractère, utilise des apostrophes : 'x' et non "x".` : e.op === 'decay' && e.e.op === 'str' ? ' Une chaîne entre guillemets est une adresse.' : ' Il manque peut-être une étoile * pour lire la valeur pointée.'}`, `${desc()} makes integer from pointer without a cast`);
      return this.conv(e, d, true);
    }
    incompatErr();
  }
  if (isPtr(d)) {
    if (isPtr(st)) {
      const dto = d.to, sto = st.to;
      const compatible = CC.sameType(CC.unqual(dto), CC.unqual(sto));
      const voidOk = (isVoid(dto) && sto.k !== 'func') || (isVoid(sto) && dto.k !== 'func');
      if (compatible || voidOk) {
        if (sto.cnst && !dto.cnst) {
          const g = K === 'assign' ? 'assignment' : K === 'init' ? 'initialization' : K === 'return' ? 'return' : `passing argument ${ctx.argn} of '${ctx.fname}'`;
          warnA('discarded-qualifiers', `${frWhere} : la donnée pointée est « const » (non modifiable), mais le pointeur d'arrivée (${ts(d)}) permettrait de la modifier.`, `${g} discards 'const' qualifier from pointer target type`);
          argNote();
        }
        if (compatible && dto.k === 'ptr' && sto.k === 'ptr' && !CC.sameType(dto.to, sto.to)) { /* ok */ }
        return this.conv(e, d);
      }
      if (isInt(dto) && isInt(sto) && dto.size === sto.size && dto.signed !== sto.signed && !dto.isBool) {
        const g = K === 'assign' ? `pointer targets in assignment from ${gt(st)} to ${gt(d)} differ in signedness` : K === 'init' ? `pointer targets in initialization of ${gt(d)} from ${gt(st)} differ in signedness`
          : K === 'return' ? `pointer targets in returning ${gt(st)} from a function with return type ${gt(d)} differ in signedness` : `pointer targets in passing argument ${ctx.argn} of '${ctx.fname}' differ in signedness`;
        warnA('pointer-sign', `${frWhere} : pointeurs vers des entiers de signes différents (${ts(st)} et ${ts(d)}).`, g);
        argNote();
        return this.conv(e, d, true);
      }
      const g = K === 'assign' ? `assignment to ${gt(d)} from incompatible pointer type ${gt(st)}` : K === 'init' ? `initialization of ${gt(d)} from incompatible pointer type ${gt(st)}`
        : K === 'return' ? `returning ${gt(st)} from a function with incompatible return type ${gt(d)}` : `passing argument ${ctx.argn} of '${ctx.fname}' from incompatible pointer type`;
      let fr = `${frWhere} : types de pointeurs incompatibles, on attend ${ts(d)} mais la valeur est ${ts(st)}.`;
      if (e.op === 'addr' && e.e.type.k === 'array') fr += ` « &${exprName(e.e)} » est l'adresse du tableau ENTIER ; pour l'adresse de la première case, écris simplement « ${exprName(e.e)} » (sans &).`;
      else if (sto.k === 'ptr' && CC.sameType(CC.unqual(sto.to), CC.unqual(dto))) fr += ' Il y a une étoile de trop (ou un & en trop).';
      else if (dto.k === 'ptr' && CC.sameType(CC.unqual(dto.to), CC.unqual(sto))) fr += ' Il manque un & (adresse) ou il y a une étoile en moins.';
      warnA('incompatible-pointer-types', fr, g);
      argNote();
      return this.conv(e, d, true);
    }
    if (isInt(st)) {
      if (isNullConst(e)) return this.conv(e, d, true);
      let fr = `${frWhere} : un nombre (${ts(st)}) est utilisé comme adresse (${ts(d)}).`;
      if (K === 'arg' && e.op === 'var' && CC.sameType(CC.unqual(d.to), CC.unqual(st))) fr += ` Il manque sûrement le « & » : écris « &${e.sym.name} » pour passer l'adresse de la variable.`;
      else if (K === 'init' || K === 'assign') fr += ' Un pointeur doit recevoir une adresse (&variable, malloc(…), NULL…).';
      warnA('int-conversion', fr, `${desc()} makes pointer from integer without a cast`);
      argNote();
      return this.conv(e, d, true);
    }
    incompatErr();
  }
  if (isAgg(d)) {
    if (isAgg(st) && CC.sameType(CC.unqual(st), d)) return e;
    incompatErr();
  }
  if (isVoid(d)) return e;
  incompatErr();
};
P.checkOverflow = function (d, e, loc) {
  if (!isInt(d) || e.op !== 'num' || isFlt(e.type) || d.isBool) return;
  const v = CC.big(e.v);
  const nv = CC.big(CC.normInt(v, d));
  if (nv === v) return;
  if (!d.signed) {
    const sd = { size: d.size, signed: true };
    if (v < 0n && CC.big(CC.normInt(v, sd)) === v) return; // ex. unsigned char c = -1 : pas d'avertissement par défaut
    this.warn(loc, 'overflow', `La valeur ${v} ne tient pas dans un ${ts(d)} (de 0 à ${(1n << BigInt(d.size * 8)) - 1n}) : elle devient ${nv}.`, `unsigned conversion from ${gt(e.type)} to ${gt(d)} changes value from '${v}' to '${nv}'`);
  } else {
    const max = (1n << BigInt(d.size * 8 - 1)) - 1n;
    this.warn(loc, 'overflow', `La valeur ${v} ne tient pas dans un ${ts(d)} (de ${-max - 1n} à ${max}) : elle devient ${nv} (dépassement de capacité).`, `overflow in conversion from ${gt(e.type)} to ${gt(d)} changes value from '${v}' to '${nv}'`);
  }
};

/* ---------- appels ---------- */
P.mkCall = function (fnExpr, lp) {
  const T = this.T;
  this.next(); // (
  const f = this.rval(fnExpr);
  let ft = null;
  if (isPtr(f.type) && f.type.to.k === 'func') ft = f.type.to;
  if (!ft) {
    const nm = fnExpr.op === 'var' ? fnExpr.sym.name : exprName(fnExpr);
    this.err(L(lp), `« ${nm} » n'est pas une fonction (c'est un ${ts(fnExpr.type)}) : on ne peut pas l'appeler avec des parenthèses.${fnExpr.op === 'var' && this.suggestFunc(nm) ? '' : ''} ${fnExpr.op === 'var' && fnExpr.sym.kind !== 'func' ? 'Une variable porte peut-être le même nom qu\'une fonction et la masque.' : ''}`, `called object ${fnExpr.op === 'var' ? `'${nm}' ` : ''}is not a function or function pointer`);
  }
  const name = fnExpr.op === 'var' ? fnExpr.sym.name : (fnExpr.op === 'deref' && fnExpr.e.op === 'var' ? fnExpr.e.sym.name : null);
  const fsym = fnExpr.op === 'var' && fnExpr.sym.kind === 'func' ? fnExpr.sym : null;
  if (this.fn && (name === 'exit' || name === 'abort' || name === '_Exit' || name === '_exit')) this.fn.early = true;
  const raw = [], spans = [];
  this.inCallArgs = (this.inCallArgs || 0) + 1;
  if (!this.is(')')) {
    for (;;) {
      const st = this.tok;
      raw.push(this.assign());
      spans.push({ file: st.file, line: st.line, col: st.col, eline: this.prev.line, ecol: this.prev.ecol });
      if (this.accept(',')) continue;
      if (!this.is(')')) {
        const t = this.tok;
        if (t.k === 'id' || t.k === 'num' || t.k === 'str' || t.k === 'chr') this.missing(')', `Il manque une virgule entre les arguments de ${name || 'la fonction'} ${CC.tokDescFr(t)} (ou une parenthèse fermante).`, `expected ')' ${CC.tokDescGcc(t)}`);
        this.missing(')', `Il manque la parenthèse fermante « ) » de l'appel ${name ? 'à ' + name : ''} ${CC.tokDescFr(t)}.`, `expected ')' ${CC.tokDescGcc(t)}`);
      }
      break;
    }
  }
  this.inCallArgs--;
  const rp = this.next();
  const np = ft.params.length;
  if (ft.proto) {
    if (raw.length < np) {
      this.enote(fsym ? fsym.tok : f.loc, `Déclarée ici avec ${np} paramètre${np > 1 ? 's' : ''} : ${ts(ft)}.`, 'declared here');
      this.err(fnExpr.loc, `La fonction « ${name || 'f'} » attend ${np} argument${np > 1 ? 's' : ''} mais tu en donnes ${raw.length}.`, `too few arguments to function '${name || 'f'}'`);
    }
    if (raw.length > np && !ft.variadic) {
      this.enote(fsym ? fsym.tok : f.loc, `Déclarée ici avec ${np} paramètre${np > 1 ? 's' : ''}.`, 'declared here');
      this.err(fnExpr.loc, `La fonction « ${name || 'f'} » attend ${np === 0 ? 'aucun argument' : np + ' argument' + (np > 1 ? 's' : '')} mais tu en donnes ${raw.length}.`, `too many arguments to function '${name || 'f'}'`);
    }
  }
  const args = raw.map((a, i) => {
    if (ft.proto && i < np) return this.convAssign(ft.params[i].type, a, { kind: 'arg', loc: a.loc, fname: name || 'f', argn: i + 1, param: ft.params[i], span: spans[i] });
    let e = this.rval(a);
    if (isVoid(e.type)) this.err(e.loc, 'Une expression void ne peut pas être passée en argument.', 'invalid use of void expression');
    if (isFlt(e.type) && e.type.name === 'float') e = this.conv(e, T.double);
    else if (isInt(e.type)) e = this.conv(e, this.promote(e.type));
    return e;
  });
  const node = { op: 'call', type: CC.unqual(ft.ret), fn: f, args, rawArgs: raw, argSpans: spans, ft, name, sym: fsym, loc: fnExpr.loc, lp: L(lp), rp: L(rp) };
  // appel qui peut écrire en mémoire (pour l'avertissement « used uninitialized » sur les tableaux)
  if (this.fn && this.fn.calls) this.fn.calls.push({ seq: this.useSeq = (this.useSeq || 0) + 1, loops: this.fn.loopStack ? this.fn.loopStack.map((l) => l.id) : [], clob: !NOCLOB_CALLS.has(name), path: [] });
  // lecture d'une case passée directement en argument : gcc la situe sur l'appel (sauf abs & co, calculés sur place)
  if (!['abs', 'labs', 'llabs', 'fabs', 'fabsf'].includes(name)) {
    for (const a of raw) if (a.aggRoot && !a.callLoc && fnExpr.loc) { const cl = Object.assign({}, fnExpr.loc); if (rp.line === cl.line) { cl.rcol = cl.col; cl.ecol = L(rp).ecol || rp.col + 1; } a.callLoc = cl; }
  }
  if (fsym && CC.checkCall) CC.checkCall(this, node);
  return node;
};

/* ---------- conditions et instructions-expressions ---------- */
P.condition = function (e, kind) {
  const r = this.requireScalar(e);
  // une affectation dont la valeur sert de condition « lit » la variable (gcc ne dit pas « set but not used »)
  const readAssigned = (x) => { if (!x || typeof x !== 'object') return; if (x.op === 'assign' && x.l && x.l.op === 'var') x.l.sym.refs++; if (x.op === 'bin' || x.op === 'logic') { readAssigned(x.l); readAssigned(x.r); } if (x.op === 'conv' || x.op === 'not') readAssigned(x.e); };
  readAssigned(e);
  if (e.op === 'assign' && !e.paren) {
    const rhs = e.r;
    const wl = e.l && e.l.op === 'var' && e.l.loc ? e.l.loc : e.loc;
    this.warn(wl, 'parentheses', `Dans ce ${kind}, « = » AFFECTE la valeur ${rhs.op === 'num' ? rhs.v : exprName(rhs)} à ${exprName(e.l)} (la condition est alors ${rhs.op === 'num' ? (Number(rhs.v) ? 'toujours vraie' : 'toujours fausse') : 'vraie si la valeur est non nulle'}). Pour COMPARER, il faut « == ».`, 'suggest parentheses around assignment used as truth value');
  }
  if (r.op === 'decay' && r.e.op === 'var') this.warn(e.loc, 'address', `L'adresse du tableau « ${r.e.sym.name} » n'est jamais NULL : cette condition est toujours vraie.`, `the address of '${r.e.sym.name}' will always evaluate as 'true'`);
  if (r.op === 'addr' && r.fdecay && r.e.op === 'var') this.warn(e.loc, 'address', `« ${r.e.sym.name} » sans parenthèses est l'adresse de la fonction (jamais nulle) : il manque « () » pour l'appeler ?`, `the address of '${r.e.sym.name}' will always evaluate as 'true'`);
  this.seqCheck(r);
  return r;
};
P.hasSideEffect = function (e) {
  if (!e) return false;
  switch (e.op) {
    case 'assign': case 'opassign': case 'incdec': case 'call': return true;
    case 'conv': return (e.explicit && isVoid(e.type)) || this.hasSideEffect(e.e);
    case 'comma': return this.hasSideEffect(e.l) || this.hasSideEffect(e.r);
    case 'cond': return this.hasSideEffect(e.c) || this.hasSideEffect(e.a) || this.hasSideEffect(e.b);
    case 'land': case 'lor': return this.hasSideEffect(e.l) || this.hasSideEffect(e.r);
    case 'bin': case 'pcmp': case 'pdiff': return this.hasSideEffect(e.l) || this.hasSideEffect(e.r);
    case 'padd': return this.hasSideEffect(e.p) || this.hasSideEffect(e.i);
    case 'deref': case 'addr': case 'decay': case 'not': case 'neg': case 'bnot': case 'pos': case 'member': return this.hasSideEffect(e.e);
    case 'cmplit': return true;
    case 'vlasize': return false;
  }
  return false;
};
P.exprStmtCheck = function (e, inFor) {
  const top = e;
  const isVoidCast = top.op === 'conv' && top.explicit && isVoid(top.type);
  if (!isVoidCast) {
    if (top.op === 'incdec' || top.op === 'opassign') {
      const v = top.op === 'incdec' ? top.e : top.l;
      // gcc 13 compte « i++ » / « i += 2 » comme une lecture : pas de « set but not used »
      if (v.op === 'var') this.markSet(v.sym);
    } else if (top.op === 'comma') {
      this.exprStmtCheck(top.r, inFor);
    } else if (!this.hasSideEffect(top)) {
      let fr = 'Cette instruction ne fait rien : sa valeur est calculée puis jetée.';
      if (top.op === 'bin' && top.bop === '==' ) fr = `« == » COMPARE ${exprName(top.l)} et ${exprName(top.r)} mais ne modifie rien : pour affecter une valeur, utilise un seul « = ».`;
      else if (top.op === 'addr' && top.fdecay) fr = `« ${exprName(top.e)} » sans parenthèses ne fait rien : pour APPELER la fonction, écris « ${exprName(top.e)}(); ».`;
      else if (top.op === 'var' || top.op === 'num') fr = `L'instruction « ${exprName(top)}; » ne fait rien.`;
      if (top.op === 'addr' && top.fdecay) this.warn(top.loc, 'unused-value', fr, 'statement with no effect');
      else this.warn(top.loc, 'unused-value', fr, 'statement with no effect');
    } else if (top.op === 'deref' && top.e.op === 'incdec' && !top.e.pre && !top.paren) {
      this.warn(top.loc, 'unused-value', `« *${exprName(top.e.e)}++ » incrémente le POINTEUR ${exprName(top.e.e)} (et lit la valeur pour rien). Pour incrémenter la valeur pointée, écris « (*${exprName(top.e.e)})++ ».`, 'value computed is not used');
    } else if (['bin', 'deref', 'member', 'not', 'neg', 'land', 'lor', 'pcmp', 'padd', 'cond'].includes(top.op) && !(top.op === 'land' || top.op === 'lor' || top.op === 'cond')) {
      this.warn(top.loc, 'unused-value', 'Le résultat de ce calcul n\'est pas utilisé.', 'value computed is not used');
    }
  }
  this.seqCheck(e);
  return e;
};
P.checkReturnLocal = function (e) {
  let x = this.rval(e);
  const isLocalObj = (n) => n.op === 'var' && (n.sym.kind === 'local' || (n.sym.kind === 'param' && !isPtr(n.sym.type))) && !n.sym.staticLocal;
  let bad = null;
  if (x.op === 'addr' && isLocalObj(x.e)) bad = x.e;
  else if (x.op === 'decay' && isLocalObj(x.e)) bad = x.e;
  else if (x.op === 'addr' && x.e.op === 'member' && !x.e.arrow && isLocalObj(x.e.e)) bad = x.e.e;
  else if (x.op === 'decay' && x.e.op === 'member' && !x.e.arrow && isLocalObj(x.e.e)) bad = x.e.e;
  if (bad) return this.warn(x.loc, 'return-local-addr', `Tu renvoies l'adresse de la variable LOCALE « ${bad.sym.name} » : elle est détruite dès la sortie de la fonction, le pointeur renvoyé sera invalide (« dangling pointer »). Utilise malloc, ou fais passer le tableau en paramètre.`, `function returns address of local variable`);
};

/* ---------- points de séquence (i = i++) ---------- */
P.seqCheck = function (e) {
  const self = this;
  const warned = new Set();
  function warnOn(sym, loc, wr) {
    if (warned.has(sym)) return;
    warned.add(sym);
    if (wr && wr.seqLoc) loc = wr.seqLoc;
    self.warn(loc, 'sequence-point', `« ${sym.name} » est modifié ET utilisé dans la même expression sans ordre garanti : le résultat est indéfini (il peut changer d'un compilateur à l'autre). Sépare en deux instructions.`, `operation on '${sym.name}' may be undefined`);
  }
  function merge(parts, loc) {
    const w = new Map(), r = new Map();
    for (let i = 0; i < parts.length; i++) for (let j = 0; j < parts.length; j++) {
      if (i === j) continue;
      for (const [s, wr] of parts[i].w) if (parts[j].w.has(s) || parts[j].r.has(s)) warnOn(s, loc, wr);
    }
    for (const p of parts) { for (const [k, v] of p.w) w.set(k, v); for (const [k, v] of p.r) r.set(k, v); }
    return { w, r };
  }
  const empty = () => ({ w: new Map(), r: new Map() });
  function walk(n) {
    if (!n) return empty();
    switch (n.op) {
      case 'var': { const x = empty(); x.r.set(n.sym, n); return x; }
      case 'num': case 'str': case 'vlasize': return empty();
      case 'assign': case 'opassign': {
        const l = walk(n.l), r = walk(n.r);
        const tgt = n.l.op === 'var' ? n.l.sym : null;
        if (tgt) {
          if (r.w.has(tgt)) warnOn(tgt, n.loc, n);
          const lr = n.op === 'assign' ? (l.r.delete(tgt), l) : l;
          const res = merge([lr, r], n.loc);
          res.w.set(tgt, n);
          return res;
        }
        return merge([l, r], n.loc);
      }
      case 'incdec': {
        const x = walk(n.e);
        if (n.e.op === 'var') { x.w.set(n.e.sym, n); }
        return x;
      }
      case 'land': case 'lor': case 'comma': case 'cond': {
        const parts = n.op === 'cond' ? [walk(n.c), walk(n.a), walk(n.b)] : [walk(n.l), walk(n.r)];
        const w = new Map(), r = new Map();
        for (const p of parts) { for (const [k, v] of p.w) w.set(k, v); for (const [k, v] of p.r) r.set(k, v); }
        return { w, r };
      }
      case 'call': return merge([walk(n.fn), ...n.args.map(walk)], n.loc);
      case 'bin': case 'pcmp': case 'pdiff': return merge([walk(n.l), walk(n.r)], n.loc);
      case 'padd': return merge([walk(n.p), walk(n.i)], n.loc);
      case 'cmplit': return empty();
      default: return n.e ? walk(n.e) : empty();
    }
  }
  walk(e);
};

/* ---------- constantes ---------- */
P.constExpr = function (what) {
  const e = this.condExpr();
  const v = this.tryConst(this.rval(e));
  if (v === null) {
    const g = what === 'case' ? 'case label does not reduce to an integer constant' : what === 'enum' ? `enumerator value for '${this.prev.s}' is not an integer constant` : 'expression is not an integer constant';
    this.err(e.loc, what === 'case' ? 'La valeur d\'un « case » doit être une constante entière connue à la compilation (pas une variable, pas une chaîne).' : 'On attend ici une constante entière (connue à la compilation).', g);
  }
  return v;
};
// Évalue une expression constante entière : renvoie un BigInt, ou null
P.tryConst = function (e) {
  if (!e) return null;
  switch (e.op) {
    case 'num': if (isFlt(e.type)) return null; return CC.big(e.v);
    case 'conv': {
      if (isFlt(e.type) || isPtr(e.type)) return null;
      if (isFlt(e.e.type)) { const f = this.evalConstF(e.e); if (f === null || !isFinite(f)) return null; return CC.big(CC.normInt(BigInt(Math.trunc(f)), e.type)); }
      const v = this.tryConst(e.e);
      return v === null ? null : CC.big(CC.normInt(v, e.type));
    }
    case 'bin': {
      if (isFlt(e.type)) return null;
      const a = this.tryConst(e.l); if (a === null) return null;
      const b = this.tryConst(e.r); if (b === null) return null;
      const t = e.type, ct = e.ct || t;
      if (isFlt(ct)) return null;
      const wrap = (v) => CC.big(CC.normInt(v, t));
      switch (e.bop) {
        case '+': return wrap(a + b); case '-': return wrap(a - b); case '*': return wrap(a * b);
        case '/': if (b === 0n) return null; return wrap(a / b);
        case '%': if (b === 0n) return null; return wrap(a % b);
        case '<<': if (b < 0n || b >= 64n) return null; return wrap(a << b);
        case '>>': if (b < 0n || b >= 64n) return null; return wrap(a >> b);
        case '&': return wrap(a & b); case '|': return wrap(a | b); case '^': return wrap(a ^ b);
        case '<': return a < b ? 1n : 0n; case '>': return a > b ? 1n : 0n; case '<=': return a <= b ? 1n : 0n;
        case '>=': return a >= b ? 1n : 0n; case '==': return a === b ? 1n : 0n; case '!=': return a !== b ? 1n : 0n;
      }
      return null;
    }
    case 'land': { const a = this.tryConst(e.l); if (a === null) return null; if (a === 0n) return 0n; const b = this.tryConst(e.r); return b === null ? null : (b !== 0n ? 1n : 0n); }
    case 'lor': { const a = this.tryConst(e.l); if (a === null) return null; if (a !== 0n) return 1n; const b = this.tryConst(e.r); return b === null ? null : (b !== 0n ? 1n : 0n); }
    case 'not': { const a = this.tryConst(e.e); return a === null ? null : (a === 0n ? 1n : 0n); }
    case 'neg': { const a = this.tryConst(e.e); return a === null ? null : CC.big(CC.normInt(-a, e.type)); }
    case 'pos': return this.tryConst(e.e);
    case 'bnot': { const a = this.tryConst(e.e); return a === null ? null : CC.big(CC.normInt(~a, e.type)); }
    case 'cond': { const c = this.tryConst(e.c); if (c === null) return null; return this.tryConst(c !== 0n ? e.a : e.b); }
  }
  return null;
};
P.evalConstF = function (e) {
  if (!e) return null;
  switch (e.op) {
    case 'num': return typeof e.v === 'bigint' ? Number(e.v) : e.v;
    case 'conv': { const v = this.evalConstF(e.e); if (v === null) return null; return isFlt(e.type) ? (e.type.name === 'float' ? Math.fround(v) : v) : isInt(e.type) ? Number(CC.normInt(BigInt(Math.trunc(v)), e.type)) : null; }
    case 'neg': { const v = this.evalConstF(e.e); return v === null ? null : -v; }
    case 'bin': {
      const a = this.evalConstF(e.l), b = this.evalConstF(e.r);
      if (a === null || b === null || !isFlt(e.type)) return null;
      const f = e.type.name === 'float' ? Math.fround : (x) => x;
      switch (e.bop) { case '+': return f(a + b); case '-': return f(a - b); case '*': return f(a * b); case '/': return f(a / b); }
      return null;
    }
  }
  return null;
};

})(typeof globalThis !== 'undefined' ? globalThis : this);
