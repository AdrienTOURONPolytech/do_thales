/* Révisions Prog Système : moteur « C simulé ».
   parser.js : analyse syntaxique + vérification des types.
   Ce fichier : jetons, portées, déclarations, structures, initialiseurs, instructions, fonctions.
   Les expressions sont dans expr.js (méthodes ajoutées au même prototype). */
(function (G) {
'use strict';
const CC = G.CC;
const { isInt, isFlt, isArith, isPtr, isScalar, isAgg, isVoid } = CC.ty;

/* Niveau d'activation de chaque avertissement (comme gcc 13) */
const WLEVEL = {
  'implicit-function-declaration': 0, 'int-conversion': 0, 'incompatible-pointer-types': 0, 'discarded-qualifiers': 0,
  'overflow': 0, 'div-by-zero': 0, 'return-local-addr': 0, 'sizeof-array-argument': 0, 'builtin-declaration-mismatch': 0,
  'implicit-int': 0, 'free-nonheap-object': 0, 'stringop-overflow': 0, 'pointer-to-int-cast': 0, 'int-to-pointer-cast': 0,
  'multichar': 0, 'excess': 0, 'return-type-void': 0, 'pedantic': 0, 'shift-count-overflow': 0, 'shift-count-negative': 0,
  'unused-variable': 1, 'unused-but-set-variable': 1, 'unused-function': 1, 'unused-value': 1, 'parentheses': 1,
  'format=': 1, 'format-extra-args': 1, 'format-security': 1, 'uninitialized': 1, 'return-type': 1, 'main': 1,
  'sequence-point': 1, 'char-subscripts': 1, 'misleading-indentation': 1, 'pointer-sign': 1, 'missing-braces': 1,
  'address': 1, 'sizeof-pointer-div': 1, 'sizeof-pointer-memaccess': 1, 'unused-label': 1, 'dangling-else': 1,
  'array-bounds': 1, 'bool-compare': 1, 'logical-not-parentheses': 1, 'int-in-bool-context': 1,
  'unused-parameter': 2, 'sign-compare': 2, 'empty-body': 2, 'type-limits': 2, 'missing-field-initializers': 2,
  'unused-but-set-parameter': 2, 'use-after-free': 1
};
CC.WLEVEL = WLEVEL;

const TYPE_KW = new Set(['void', 'char', 'short', 'int', 'long', 'float', 'double', 'signed', 'unsigned', '_Bool',
  'struct', 'union', 'enum', 'typedef', 'static', 'extern', 'auto', 'register', 'const', 'volatile', 'restrict',
  '__restrict', 'inline', '__inline', '_Noreturn', '__extension__', '__attribute__', '_Alignas']);

// candidats des suggestions pour un nom de type inconnu (c_common_reswords de gcc 13, en C17)
const PARSER_TYPE_KEYWORDS = ['_Alignas', '_Atomic', '_Bool', '_Float16', '_Float32', '_Float64', '_Float128', '_Float32x',
  '_Float64x', '_Float128x', '_Decimal32', '_Decimal64', '_Decimal128', '__auto_type', '__complex__', '__int128', 'char', 'const',
  'double', 'enum', 'float', 'int', 'long', 'restrict', 'short', 'signed', 'struct', 'typeof', 'union', 'unsigned', 'void', 'volatile'];

const L = (t) => (t.inc ? { file: t.file, line: t.line, col: t.col, ecol: t.ecol || t.col + 1, inc: t.inc } : { file: t.file, line: t.line, col: t.col, ecol: t.ecol || t.col + 1 });
// texte d'un accès « t[i] » pour les messages
const exprNameAcc = (u) => { try { return CC.exprName ? CC.exprName(u.acc) : u.sym.name; } catch (e) { return u.sym.name; } };

function tokDescGcc(t) {
  if (!t || t.k === 'eof') return 'at end of input';
  if (t.k === 'num') return 'before numeric constant';
  if (t.k === 'str') return 'before string constant';
  if (t.k === 'chr') return 'before character constant';
  if (t.k === 'id') return `before '${t.s}'`;
  return `before '${t.s}' token`;
}
function tokDescFr(t) {
  if (!t || t.k === 'eof') return 'à la fin du fichier';
  if (t.k === 'str') return `avant la chaîne ${t.s.length > 20 ? t.s.slice(0, 18) + '…"' : t.s}`;
  return `avant « ${t.s} »`;
}
CC.tokDescGcc = tokDescGcc; CC.tokDescFr = tokDescFr;

const HEADER_OF_TYPE = { size_t: 'stddef.h', FILE: 'stdio.h', bool: 'stdbool.h', int8_t: 'stdint.h', uint8_t: 'stdint.h',
  int16_t: 'stdint.h', uint16_t: 'stdint.h', int32_t: 'stdint.h', uint32_t: 'stdint.h', int64_t: 'stdint.h',
  uint64_t: 'stdint.h', ssize_t: 'sys/types.h', time_t: 'time.h', ptrdiff_t: 'stddef.h', intptr_t: 'stdint.h', uintptr_t: 'stdint.h',
  pid_t: 'sys/types.h', mode_t: 'sys/types.h', off_t: 'sys/types.h', uid_t: 'sys/types.h' };

class Parser {
  constructor(toks, opts) {
    opts = opts || {};
    this.toks = toks; this.p = 0; this.prev = null;
    this.o = opts;
    this.M = opts.model || CC.MODELS.LP64;
    this.T = opts.T || CC.makeTypes(this.M);
    this.diags = opts.diags || [];
    this.file = opts.file || 'main.c';
    this.wlevel = opts.Wextra ? 2 : opts.Wall ? 1 : 0;
    this.wdisabled = opts.wno || new Set();
    this.scopes = [{ vars: new Map(), tags: new Map() }];
    this.tu = { file: this.file, globals: [], funcs: [], strings: [], strMap: new Map(), syms: [], usedHeaders: new Set(opts.headers || []) };
    this.fn = null;
    this.uid = 0;
    this.sys = false;
  }

  /* ---------- jetons ---------- */
  get tok() { return this.toks[this.p]; }
  peek(k) { return this.toks[Math.min(this.p + k, this.toks.length - 1)]; }
  next() { const t = this.toks[this.p]; if (t.k !== 'eof') this.p++; this.prev = t; return t; }
  is(s) { const t = this.toks[this.p]; return (t.k === 'p' || t.k === 'id') && t.s === s; }
  isAt(k, s) { const t = this.peek(k); return (t.k === 'p' || t.k === 'id') && t.s === s; }
  accept(s) { if (this.is(s)) { this.next(); return true; } return false; }
  isIdent(t) { t = t || this.tok; return t.k === 'id' && !CC.KEYWORDS.has(t.s); }

  /* ---------- diagnostics ---------- */
  diag(sev, loc, fr, gcc, extra) {
    const d = CC.Diag(sev, loc, fr, gcc, extra);
    if (this.fn && !d.func) d.func = this.fn.name;
    this.diags.push(d);
    return d;
  }
  err(t, fr, gcc, extra) {
    const loc = t && t.line != null ? (t.file ? t : Object.assign({ file: this.file }, t)) : L(this.tok);
    const d = CC.Diag('error', loc, fr, gcc, extra);
    if (this.fn) d.func = this.fn.name;
    if (this.pendingNotes && this.pendingNotes.length) { d.notes = this.pendingNotes; this.pendingNotes = []; }
    throw new CC.CompileError(d);
  }
  // note qui accompagne l'erreur sur le point d'être signalée (affichée après elle)
  enote(loc, fr, gcc) { (this.pendingNotes || (this.pendingNotes = [])).push(CC.Diag('note', loc, fr, gcc)); }
  warn(loc, flag, fr, gcc, extra) {
    if (this.sys) return null;
    const lvl = WLEVEL[flag] == null ? 0 : WLEVEL[flag];
    if (lvl > this.wlevel || this.wdisabled.has(flag)) return null;
    const W = this.o.Werror ? '-Werror=' : '-W';
    const suffix = flag === 'excess' || flag === 'pedantic' || flag === 'return-type-void' ? (flag === 'return-type-void' ? ` [${W}return-type]` : '') : ` [${W}${flag}]`;
    return this.diag(this.o.Werror ? 'error' : 'warning', loc, fr, gcc + suffix, Object.assign({ flag, werror: !!this.o.Werror }, extra || {}));
  }
  note(loc, fr, gcc, extra) { if (!this.sys) this.diags.push(Object.assign(CC.Diag('note', loc, fr, gcc), extra || {})); }
  hint(loc, fr, extra) { if (!this.sys) this.diags.push(Object.assign(CC.Diag('hint', loc, fr, ''), extra || {})); }

  expect(s, ctx) {
    if (this.is(s)) return this.next();
    const t = this.tok, pv = this.prev;
    const what = { ';': 'un point-virgule « ; »', ')': 'une parenthèse fermante « ) »', ']': 'un crochet fermant « ] »',
      '}': 'une accolade fermante « } »', '(': 'une parenthèse ouvrante « ( »', '{': 'une accolade ouvrante « { »',
      ':': 'deux-points « : »', ',': 'une virgule « , »', '=': 'un signe « = »' }[s] || `« ${s} »`;
    let fr = `Il manque ${what} ${tokDescFr(t)}.`;
    if (s === ';' && t.line > (pv ? pv.line : 0)) fr = `Il manque ${what} à la fin de la ligne ${pv.line} : en C, chaque instruction se termine par « ; ».`;
    if (ctx) fr += ' ' + ctx;
    const gcc = t.k === 'eof' && s === '}' ? 'expected declaration or statement at end of input' : `expected '${s}' ${tokDescGcc(t)}`;
    if (s === ';' || s === ')' || s === ']') this.missing(s, fr, gcc);
    this.err(L(t), fr, gcc, t.k === 'eof' ? undefined : { fixit: s });
  }
  // jeton fermant oublié (« ; », « ) », « ] ») : même présentation que gcc 13
  // (curseur juste après le jeton précédent, correction proposée, jeton suivant et parenthèse ouvrante soulignés)
  missing(s, fr, gcc) {
    const t = this.tok, pv = this.prev;
    if (t.k === 'eof' || !pv) this.err(L(t), fr, gcc);
    const extra = { fixit: s, ranges: [L(t)] };
    if (s === ')' || s === ']') {
      const open = this.findOpen(s === ')' ? '(' : '[', s);
      if (open) {
        const oloc = { file: open.file, line: open.line, col: open.col, ecol: open.col + 1 };
        if (open.file === pv.file && open.line === pv.line) extra.ranges.push(oloc);
        else this.enote(oloc, `La ${s === ')' ? 'parenthèse' : 'crochet'} ouvrante correspondante est ici (ligne ${open.line}).`, `to match this '${s === ')' ? '(' : '['}'`);
      }
    }
    this.err({ file: pv.file, line: pv.line, col: pv.ecol, ecol: pv.ecol + 1 }, fr, gcc, extra);
  }
  // dernière parenthèse (ou crochet) ouvrante pas encore refermée avant le jeton courant
  findOpen(open, close) {
    let depth = 0;
    for (let j = this.p - 1; j >= 0; j--) {
      const k = this.toks[j];
      if (!k || k.k === 'eof') continue;
      if (k.s === close && k.k === 'p') depth++;
      else if (k.s === open && k.k === 'p') { if (depth === 0) return k; depth--; }
      if (k.s === ';' || k.s === '{' || k.s === '}') { if (depth === 0 && open === '(' && k.s !== ';') return null; }
    }
    return null;
  }
  // expression « complète » (instruction, condition, return) : gcc y situe les lectures de variables
  // non initialisées (opérateur principal, souligné sur toute l'expression)
  fullExpr() {
    const start = this.tok;
    const saved = this.curUses;
    this.curUses = [];
    const e = this.expr();
    const end = this.prev;
    const loc = Object.assign({}, e.loc);
    if (start.line === loc.line && end.line === loc.line && start.file === loc.file) {
      loc.rcol = start.col; loc.ecol = Math.max(end.ecol, (loc.col || 0) + 1);
      if (e.op === 'call' && e.rp) loc.ecol = e.rp.ecol || e.rp.col + 1;
    }
    for (const u of this.curUses) if (!u.fullLoc) u.fullLoc = loc;
    if (saved) saved.push(...this.curUses);
    this.curUses = saved;
    return e;
  }
  expectSemiAfterDecl(hadInit) {
    if (this.accept(';')) return;
    const t = this.tok, pv = this.prev;
    if (t.k === 'eof') this.err(L(t), 'Le fichier se termine au milieu d\'une déclaration : il manque « ; » (et peut-être une accolade « } »).', 'expected \';\' at end of input');
    const fr = `Il manque un point-virgule « ; » à la fin de la déclaration (ligne ${pv.line}).`;
    // messages de gcc 13 : après une valeur initiale « expected ',' or ';' », sinon selon le jeton suivant
    if (hadInit) this.err(L(t), fr, `expected ',' or ';' ${tokDescGcc(t)}`);
    if (this.isTypeStart(t)) this.missing(';', fr, `expected ';' ${tokDescGcc(t)}`);
    if (t.line > pv.line) this.err(L(t), fr, `expected '=', ',', ';', 'asm' or '__attribute__' ${tokDescGcc(t)}`);
    this.err(L(t), `Déclaration mal terminée ${tokDescFr(t)} : après un nom de variable on attend « = valeur », « , » ou « ; ».`, `expected '=', ',', ';', 'asm' or '__attribute__' ${tokDescGcc(t)}`);
  }

  /* ---------- portées ---------- */
  get scope() { return this.scopes[this.scopes.length - 1]; }
  pushScope() { this.scopes.push({ vars: new Map(), tags: new Map() }); }
  popScope() { return this.scopes.pop(); }
  lookup(name) {
    for (let i = this.scopes.length - 1; i >= 0; i--) { const e = this.scopes[i].vars.get(name); if (e) return e; }
    return null;
  }
  lookupTag(name) {
    for (let i = this.scopes.length - 1; i >= 0; i--) { const e = this.scopes[i].tags.get(name); if (e) return e; }
    return null;
  }
  isTypedefName(t) {
    if (t.k !== 'id' || CC.KEYWORDS.has(t.s)) return false;
    const e = this.lookup(t.s);
    return !!e && e.kind === 'typedef';
  }
  isTypeStart(t) { t = t || this.tok; return t.k === 'id' && (TYPE_KW.has(t.s) || t.s === 'typeof' || t.s === '__typeof__' || this.isTypedefName(t)); }
  visibleNames() {
    const s = new Set();
    for (const sc of this.scopes) for (const k of sc.vars.keys()) s.add(k);
    return [...s];
  }
  /* « did you mean … ? » comme lookup_name_fuzzy de gcc : on examine les portées de la plus interne
     à la plus externe, chacune de la déclaration la plus récente à la plus ancienne (sans les fonctions
     déclarées implicitement), puis les macros, puis (pour un type) les mots-clés.
     kind : 'name' (identifiant), 'func' (appel de fonction), 'type' (nom de type). */
  fuzzySuggest(goal, kind) {
    const hide = CC.reservedName(goal) ? () => false : CC.reservedName;
    const out = [], seen = new Set();
    const add = (n) => { if (!seen.has(n) && !hide(n)) { seen.add(n); out.push(n); } };
    const isFn = (e) => e.kind === 'var' && (e.sym.kind === 'func' || (e.sym.type && e.sym.type.kind === 'ptr' && e.sym.type.to && e.sym.type.to.kind === 'func'));
    const isSys = (e) => (e.kind === 'typedef' && e.sys) || (e.kind === 'var' && e.sym.lib && !e.sym.declaredByUser);
    const sysLater = [];
    for (let i = this.scopes.length - 1; i >= 0; i--) {
      const ents = [...this.scopes[i].vars];
      for (let k = ents.length - 1; k >= 0; k--) {
        const [n, e] = ents[k];
        if (e.kind === 'var' && e.sym.implicit) continue;
        if (kind === 'func' && !isFn(e)) continue;
        if (kind === 'type' && e.kind !== 'typedef') continue;
        if (isSys(e)) sysLater.push(n); else add(n);
      }
    }
    // ce que déclarent les vrais en-têtes inclus (glibc), dans leur ordre : les plus récents d'abord
    const HN = CC.HEADER_NAMES || {}, hs = [...this.tu.usedHeaders];
    const hdr = [], hseen = new Set();
    for (const h of hs) {
      const H = HN[h];
      if (!H) continue;
      for (const n of kind === 'func' ? H.f : kind === 'type' ? H.t : H.f.concat(H.t)) if (!hseen.has(n)) { hseen.add(n); hdr.push(n); }
    }
    for (let k = hdr.length - 1; k >= 0; k--) add(hdr[k]);
    for (const n of sysLater) add(n);
    const macros = [];
    for (const h of hs) for (const m of (HN[h] || {}).m || []) if (!hide(m)) macros.push(m);
    for (const m of this.o.macros || []) if (!hide(m)) macros.push(m);
    const bm = new CC.BestMatch(goal);
    for (const n of out) bm.consider(n);
    bm.considerLate(macros);
    // pour un type : les mots-clés qui commencent un type (table c_common_reswords de gcc, orthographe
    // canonique), examinés en dernier ; gcc ne filtre pas les noms réservés ici
    if (kind === 'type') for (const w of PARSER_TYPE_KEYWORDS) bm.consider(w);
    return bm.get();
  }
  newSym(props) {
    const s = Object.assign({ uid: ++this.uid, refs: 0, set: false, addrTaken: false, tu: this.file }, props);
    return s;
  }

  /* ---------- spécificateurs de type ---------- */
  skipAttribute() {
    this.next();
    this.expect('('); this.expect('(');
    let depth = 2;
    while (depth > 0 && this.tok.k !== 'eof') { const t = this.next(); if (t.s === '(') depth++; else if (t.s === ')') depth--; }
  }
  declspec(attr) {
    const T = this.T;
    const cnt = { void: 0, _Bool: 0, char: 0, short: 0, int: 0, long: 0, float: 0, double: 0, signed: 0, unsigned: 0 };
    let ty = null, cnst = false, vol = false, any = false, first = this.tok, defined = false;
    const anyCnt = () => Object.values(cnt).some((v) => v > 0);
    const two = (t) => this.err(L(t), `Deux types dans la même déclaration (« ${t.s} » en trop) : une variable n'a qu'un seul type.`, 'two or more data types in declaration specifiers');
    for (;;) {
      const t = this.tok;
      if (t.k !== 'id') break;
      const s = t.s;
      if (s === 'typedef' || s === 'static' || s === 'extern' || s === 'auto' || s === 'register') {
        if (!attr) this.err(L(t), `« ${s} » n'est pas autorisé ici.`, `expected expression ${tokDescGcc(t)}`);
        if (s !== 'auto' && s !== 'register') {
          if (attr.sc && attr.sc !== s) this.err(L(t), `« ${attr.sc} » et « ${s} » ne peuvent pas être combinés.`, 'multiple storage classes in declaration specifiers');
          attr.sc = s;
        } else attr.register = s === 'register';
        this.next(); any = true; continue;
      }
      if (s === 'inline' || s === '__inline') { if (attr) attr.inline = true; this.next(); continue; }
      if (s === '_Noreturn') { if (attr) attr.noreturn = true; this.next(); continue; }
      if (s === 'const') { cnst = true; this.next(); any = true; continue; }
      if (s === 'volatile') { vol = true; this.next(); continue; }
      if (s === 'restrict' || s === '__restrict' || s === '__extension__') { this.next(); continue; }
      if (s === '__attribute__') { this.skipAttribute(); continue; }
      if (s === '_Alignas') { this.next(); this.expect('('); this.isTypeStart() ? this.typeName() : this.condExpr(); this.expect(')'); continue; }
      if (s === 'struct' || s === 'union' || s === 'enum') {
        if (ty || anyCnt()) two(t);
        this.next();
        const r = s === 'enum' ? this.enumSpec(t) : this.structSpec(s, t);
        ty = r.type; defined = r.defined; any = true; continue;
      }
      if (s === 'typeof' || s === '__typeof__') {
        if (ty || anyCnt()) two(t);
        this.next(); this.expect('(');
        ty = this.isTypeStart() ? this.typeName() : this.expr().type;
        this.expect(')'); any = true; continue;
      }
      if (s in cnt) {
        if (ty) two(t);
        cnt[s]++; this.next(); any = true; continue;
      }
      if (!ty && !anyCnt() && this.isTypedefName(t)) { ty = this.lookup(s).type; this.next(); any = true; continue; }
      break;
    }
    if (attr) attr.defined = defined;
    if (!ty) {
      if (!anyCnt()) {
        if (!any) return null;
        // « static x; » ou « const x; » : int implicite
        this.warn(L(first), 'implicit-int', `Type manquant : « ${first.s} » sans type, gcc suppose « int ». Écris le type explicitement.`, `type defaults to 'int' in declaration of '${this.tok.s}'`);
        ty = T.int;
      } else {
        const c = cnt;
        const bad = (a, b) => this.err(L(first), `« ${a} » et « ${b} » ne peuvent pas être combinés.`, `both '${a}' and '${b}' in declaration specifiers`);
        if (c.signed && c.unsigned) bad('signed', 'unsigned');
        if (c.short && c.long) bad('long', 'short');
        if (c.long > 2) this.err(L(first), '« long long long » : c\'est trop long !', "'long long long' is too long for GCC");
        const sg = c.signed || c.unsigned;
        if (c.void) { if (c.void > 1 || anyOther(c, 'void')) two(first); ty = T.void; }
        else if (c._Bool) { if (anyOther(c, '_Bool')) two(first); ty = T.bool; }
        else if (c.float) { if (anyOther(c, 'float')) { if (sg) bad(c.unsigned ? 'unsigned' : 'signed', 'float'); two(first); } ty = T.float; }
        else if (c.double) {
          if (sg) bad(c.unsigned ? 'unsigned' : 'signed', 'double');
          if (c.short || c.char || c.int || c.long > 1) two(first);
          ty = c.long ? T.ldouble : T.double;
        } else if (c.char) {
          if (c.short || c.long || c.int || c.char > 1) two(first);
          ty = c.unsigned ? T.uchar : c.signed ? T.schar : T.char;
        } else if (c.short) ty = c.unsigned ? T.ushort : T.short;
        else if (c.long === 2) ty = c.unsigned ? T.ullong : T.llong;
        else if (c.long === 1) ty = c.unsigned ? T.ulong : T.long;
        else ty = c.unsigned ? T.uint : T.int;
        if (c.int > 1) two(first);
      }
    }
    if (cnst) ty = CC.qual(ty, true);
    if (vol) ty = CC.derive(ty, { vol: true });
    return ty;
    function anyOther(c, k) { return Object.keys(c).some((x) => x !== k && c[x] > 0); }
  }

  newStruct(kind, tag, tagTok) {
    return { k: kind, tag, id: ++this.uid, fields: [], size: 0, align: 1, complete: false, loc: tagTok ? L(tagTok) : null };
  }
  structSpec(kind, kwTok) {
    let tag = null, tagTok = null;
    if (this.isIdent()) { tagTok = this.next(); tag = tagTok.s; this.lastTag = L(tagTok); }
    if (!this.is('{')) {
      if (!tag) this.err(L(this.tok), `Après « ${kind} » il faut un nom de structure ou une accolade « { ».`, `expected '{' ${tokDescGcc(this.tok)}`);
      const found = this.lookupTag(tag);
      if (found) {
        if (found.k !== kind) this.err(L(tagTok), `« ${tag} » a été défini comme ${found.k} et non comme ${kind}.`, `'${tag}' defined as wrong kind of tag`);
        // « struct S; » seul redéclare dans la portée courante
        if (this.is(';') && !this.scope.tags.has(tag)) { const t = this.newStruct(kind, tag, tagTok); this.scope.tags.set(tag, t); return { type: t }; }
        return { type: found };
      }
      const t = this.newStruct(kind, tag, tagTok);
      this.scopes[this.fn && !this.is(';') ? this.scopes.length - 1 : this.scopes.length - 1].tags.set(tag, t);
      return { type: t };
    }
    const open = this.next();
    let t = null;
    if (tag) {
      const ex = this.scope.tags.get(tag);
      if (ex && ex.k === kind && !ex.complete) t = ex;
      else if (ex && ex.complete) {
        this.enote(ex.loc, 'Première définition ici.', `originally defined here`);
        this.err(L(tagTok), `La structure « ${kind} ${tag} » est définie deux fois.`, `redefinition of '${kind} ${tag}'`);
      } else if (ex) this.err(L(tagTok), `« ${tag} » a déjà été défini comme ${ex.k}.`, `'${tag}' defined as wrong kind of tag`);
      else { t = this.newStruct(kind, tag, tagTok); this.scope.tags.set(tag, t); }
    } else t = this.newStruct(kind, null, kwTok);
    const fields = [];
    const names = new Set();
    while (!this.is('}')) {
      if (this.tok.k === 'eof') this.err(L(this.tok), `La définition de « ${kind}${tag ? ' ' + tag : ''} » n'est jamais fermée : il manque « }; ».`, "expected specifier-qualifier-list at end of input");
      const st = this.tok;
      if (this.isIdent(st) && !this.isTypedefName(st)) this.unknownTypeName(st);
      const bt = this.declspec(null);
      if (!bt) this.err(L(st), `Dans une structure on attend la déclaration d'un champ (type puis nom), pas « ${st.s} ».`, `expected specifier-qualifier-list ${tokDescGcc(st)}`);
      if (this.is(';')) {
        this.next();
        if (isAgg(bt) && !bt.tag) {
          // structure anonyme (C11) : ses champs sont promus
          for (const f of bt.fields) { fields.push({ name: f.name, type: f.type, tok: f.tok, anonOff: true, sub: bt, subOff: f.offset }); names.add(f.name); }
        } else this.warn(L(st), 'pedantic', 'Cette ligne ne déclare aucun champ.', 'declaration does not declare anything');
        continue;
      }
      for (;;) {
        const d = this.declarator(bt, false);
        if (this.is(':')) this.err(L(this.tok), 'Les champs de bits (« : nombre ») ne sont pas pris en charge par le simulateur (hors programme).', 'bit-fields are not supported by the simulator');
        const ft = d.type;
        if (ft.k === 'func') this.err(L(d.tok), `Le champ « ${d.name} » est déclaré comme une fonction : utilise un pointeur de fonction « (*${d.name}) ».`, `field '${d.name}' declared as a function`);
        if (isVoid(ft) || (isAgg(ft) && !ft.complete)) {
          const self = isAgg(ft) && ft === t;
          this.err(L(d.tok), self ? `Le champ « ${d.name} » a le type de la structure elle-même, ce qui est impossible (taille infinie). Utilise un pointeur : « ${CC.typeStr(ft)} *${d.name}; ».`
            : `Le champ « ${d.name} » a un type incomplet (${CC.typeStr(ft)}) : sa taille est inconnue à cet endroit.`, `field '${d.name}' has incomplete type`);
        }
        if (names.has(d.name)) this.err(L(d.tok), `Deux champs s'appellent « ${d.name} » dans la même structure.`, `duplicate member '${d.name}'`);
        names.add(d.name);
        fields.push({ name: d.name, type: ft, tok: L(d.tok) });
        if (this.accept(',')) continue;
        if (this.is('}')) { this.warn(L(this.tok), 'pedantic', 'Il manque le « ; » après le dernier champ de la structure.', 'no semicolon at end of struct or union'); break; }
        if (!this.is(';')) this.err(L(this.tok), `Il manque un « ; » après le champ « ${d.name} » ${tokDescFr(this.tok)}.`, `expected ':', ',', ';', '}' or '__attribute__' ${tokDescGcc(this.tok)}`);
        this.next();
        break;
      }
    }
    const close = this.next();
    // disposition en mémoire (alignements comme gcc x86-64)
    let off = 0, align = 1;
    fields.forEach((f, i) => {
      if (f.type.k === 'array' && f.type.n == null && i !== fields.length - 1) this.err(f.tok, 'Un tableau sans taille n\'est autorisé qu\'en dernier champ (« flexible array member »).', 'flexible array member not at end of struct');
      const a = f.type.align || 1;
      if (f.anonOff) {
        if (!f.sub._placed) { off = CC.alignUp(off, f.sub.align); f.sub._base = kind === 'union' ? 0 : off; f.sub._placed = true; if (kind !== 'union') off += f.sub.size; }
        f.offset = f.sub._base + f.subOff; align = Math.max(align, f.sub.align); return;
      }
      if (kind === 'union') { f.offset = 0; off = Math.max(off, f.type.size); }
      else { off = CC.alignUp(off, a); f.offset = off; off += f.type.size; }
      align = Math.max(align, a);
    });
    for (const f of fields) if (f.sub) { delete f.sub._placed; delete f.sub._base; }
    t.fields = fields;
    t.align = align;
    t.size = CC.alignUp(off, align);
    t.complete = true;
    t.loc = t.loc || L(open);
    t.endLine = close.line;
    if (!fields.length) this.warn(L(open), 'pedantic', 'Structure sans aucun champ.', `${kind} has no members`);
    // oubli du ; après la définition
    if (this.isTypeStart() && this.tok.line > close.line && !this.isTypedefName(this.tok)) {
      this.err(L(this.tok), `Il manque le point-virgule après l'accolade fermante de la définition de « ${kind}${tag ? ' ' + tag : ''} » (ligne ${close.line}) : on écrit « }; ».`, `expected ';', identifier or '(' ${tokDescGcc(this.tok)}`);
    }
    return { type: t, defined: true };
  }
  enumSpec(kwTok) {
    const T = this.T;
    let tag = null, tagTok = null;
    if (this.isIdent()) { tagTok = this.next(); tag = tagTok.s; }
    if (!this.is('{')) {
      if (!tag) this.err(L(this.tok), 'Après « enum » il faut un nom ou une accolade « { ».', `expected '{' ${tokDescGcc(this.tok)}`);
      const found = this.lookupTag(tag);
      if (found) return { type: found };
      const t = CC.derive(T.uint, { enumTag: tag, incompleteEnum: true });
      this.scope.tags.set(tag, t);
      return { type: t };
    }
    this.next();
    const ty = CC.derive(T.uint, { enumTag: tag || '<anonyme>', isEnum: true });
    if (tag) {
      const ex = this.scope.tags.get(tag);
      if (ex && !ex.incompleteEnum) this.err(L(tagTok), `L'énumération « enum ${tag} » est définie deux fois.`, `redeclaration of 'enum ${tag}'`);
      this.scope.tags.set(tag, ty);
    }
    let val = 0, neg = false, close;
    for (;;) {
      if (this.is('}')) { close = this.next(); break; }
      const nt = this.tok;
      if (!this.isIdent(nt)) this.err(L(nt), `Dans un enum on attend un nom de constante, pas « ${nt.s} ».`, `expected identifier ${tokDescGcc(nt)}`);
      this.next();
      if (this.accept('=')) val = Number(this.constExpr('enum'));
      if (val < 0) neg = true;
      const ex = this.scope.vars.get(nt.s);
      if (ex) this.err(L(nt), `« ${nt.s} » est déjà déclaré dans cette portée.`, `redeclaration of enumerator '${nt.s}'`);
      this.scope.vars.set(nt.s, { kind: 'enum', value: val, type: T.int, tok: L(nt) });
      val++;
      if (this.accept(',')) continue;
      close = this.expect('}');
      break;
    }
    if (neg) { Object.assign(ty, { signed: true, name: 'int', gname: 'int' }); }
    if (this.isTypeStart() && this.tok.line > close.line && !this.isTypedefName(this.tok)) {
      this.err(L(this.tok), `Il manque le point-virgule après l'accolade fermante de l'enum (ligne ${close.line}).`, `expected ';', identifier or '(' ${tokDescGcc(this.tok)}`);
    }
    return { type: ty, defined: true };
  }

  /* ---------- déclarateurs ---------- */
  pointers(ty) {
    while (this.accept('*')) {
      ty = this.T.ptr(ty);
      for (;;) {
        if (this.accept('const')) ty = CC.qual(ty, true);
        else if (this.accept('volatile') || this.accept('restrict') || this.accept('__restrict')) continue;
        else if (this.is('__attribute__')) this.skipAttribute();
        else break;
      }
    }
    return ty;
  }
  isParamListAt(k) {
    const t = this.peek(k);
    return (t.k === 'p' && (t.s === ')' || t.s === '...')) || this.isTypeStart(t);
  }
  declarator(ty, abstractOk) {
    ty = this.pointers(ty);
    if (this.is('(') && !(abstractOk && this.isParamListAt(1))) {
      const start = this.p;
      this.next();
      const save = this.diags.length;
      this.declarator(this.T.int, abstractOk);
      this.expect(')');
      ty = this.typeSuffix(ty, null, null);
      const end = this.p;
      this.p = start + 1;
      this.diags.length = save;
      const d = this.declarator(ty, abstractOk);
      this.p = end;
      this.prev = this.toks[end - 1];
      return d;
    }
    let name = null, tok = this.tok;
    if (this.isIdent()) { name = tok.s; this.next(); }
    else if (!abstractOk) {
      const t = this.tok;
      if (t.k === 'id' && CC.KEYWORDS.has(t.s)) this.err(L(t), `« ${t.s} » est un mot-clé du C : il ne peut pas servir de nom de variable ou de fonction.`, `expected identifier or '(' ${tokDescGcc(t)}`);
      if (t.k === 'num') this.err(L(t), 'Un nom de variable ne peut pas commencer par un chiffre.', `expected identifier or '(' ${tokDescGcc(t)}`);
      this.err(L(t), `On attend ici un nom (identifiant) ${tokDescFr(t)}.`, `expected identifier or '(' ${tokDescGcc(t)}`);
    }
    ty = this.typeSuffix(ty, name, tok);
    return { name, tok: L(tok), type: ty };
  }
  typeSuffix(ty, name, tok) {
    const T = this.T;
    if (this.is('(')) return this.funcParams(ty, name, tok);
    if (this.is('[')) {
      const lb = this.next();
      while (this.accept('static') || this.accept('const') || this.accept('restrict') || this.accept('__restrict')) { /* ignorés */ }
      let n = null, vla = null;
      if (!this.is(']')) {
        if (this.is('*') && this.isAt(1, ']')) { this.next(); vla = { star: true }; }
        else {
          const e = this.rval(this.assign());
          if (!isInt(e.type)) this.err(e.loc, `La taille du tableau${name ? ' « ' + name + ' »' : ''} doit être un nombre entier (ici : ${CC.typeStr(e.type)}).`, `size of array ${name ? `'${name}' ` : ''}has non-integer type`);
          const cv = this.tryConst(e);
          if (cv !== null) {
            n = Number(cv);
            if (n < 0) this.err(e.loc, `La taille du tableau${name ? ' « ' + name + ' »' : ''} est négative (${n}).`, `size of array ${name ? `'${name}' ` : ''}is negative`);
          } else vla = { e, id: ++this.uid };
        }
      }
      this.expect(']', 'Les crochets d\'un tableau vont par paire : [taille].');
      const inner = this.typeSuffix(ty, name, tok);
      if (inner.k === 'func') this.err(tok ? L(tok) : L(lb), `« ${name} » est déclaré comme un tableau de fonctions : impossible (utilise un tableau de pointeurs de fonction).`, `declaration of '${name}' as array of functions`);
      if (isVoid(inner)) this.err(tok ? L(tok) : L(lb), `« ${name || 'tableau'} » est un tableau de void : void n'a pas de taille.`, `declaration of '${name}' as array of voids`);
      if (isAgg(inner) && !inner.complete) this.err(tok ? L(tok) : L(lb), `Tableau de ${CC.typeStr(inner)} alors que cette structure n'est pas encore définie (taille inconnue).`, `array type has incomplete element type '${CC.gccType(inner)}'`);
      if (inner.k === 'array' && inner.n == null && !inner.vla) {
        this.enote(tok ? L(tok) : L(lb), `Pour un tableau à plusieurs dimensions, seule la première taille peut être omise : ${name || 't'}[][${'N'}].`, `declaration of '${name}' as multidimensional array must have bounds for all dimensions except the first`);
        this.err(tok ? L(tok) : L(lb), 'Tableau de tableaux sans taille : il manque une dimension.', `array type has incomplete element type '${CC.gccType(inner)}'`);
      }
      const at = T.array(inner, n, vla);
      if (vla || inner.vm) at.vm = true;
      return at;
    }
    return ty;
  }
  funcParams(ret, name, tok) {
    const T = this.T;
    const lp = this.next();
    if (ret.k === 'func') this.err(tok ? L(tok) : L(lp), `La fonction « ${name} » ne peut pas renvoyer une fonction (renvoie plutôt un pointeur de fonction).`, `'${name}' declared as function returning a function`);
    if (ret.k === 'array') this.err(tok ? L(tok) : L(lp), `La fonction « ${name} » ne peut pas renvoyer un tableau : renvoie un pointeur (ou une structure qui contient le tableau).`, `'${name}' declared as function returning an array`);
    if (this.is('void') && this.isAt(1, ')')) { this.next(); this.next(); return T.func(ret, [], false, true); }
    if (this.accept(')')) return T.func(ret, [], false, false);
    const params = [];
    let variadic = false;
    this.pushScope();
    for (;;) {
      if (this.accept('...')) { variadic = true; this.expect(')'); break; }
      const pt = this.tok;
      if (!this.isTypeStart(pt)) {
        if (this.isIdent(pt) && (this.peek(1).k === 'id' || this.isAt(1, '*'))) this.unknownTypeName(pt);
        if (this.isIdent(pt)) this.err(L(pt), `Paramètre « ${pt.s} » sans type : en C, chaque paramètre doit avoir son type (ex. « int ${pt.s} »).`, `expected declaration specifiers or '...' ${tokDescGcc(pt)}`);
        this.err(L(pt), `On attend la déclaration d'un paramètre (type puis nom) ${tokDescFr(pt)}.`, `expected declaration specifiers or '...' ${tokDescGcc(pt)}`);
      }
      const attr = {};
      const bt = this.declspec(attr);
      if (attr.sc && attr.sc !== 'register') this.err(L(pt), `« ${attr.sc} » n'est pas permis pour un paramètre.`, `storage class specified for parameter '${this.tok.s}'`);
      const d = this.declarator(bt, true);
      let t = d.type, wasArray = null;
      if (t.k === 'array') { wasArray = t; t = T.ptr(t.of); if (t.of && t.of.vm) t.vm = true; }
      else if (t.k === 'func') t = T.ptr(t);
      if (isVoid(t)) {
        if (d.name) this.err(d.tok, `Le paramètre « ${d.name} » a le type void, qui n'a pas de valeur.`, `parameter ${params.length + 1} ('${d.name}') has incomplete type`);
        this.err(L(pt), '« void » doit être le seul paramètre : « (void) » signifie « aucun paramètre ».', "'void' must be the only parameter");
      }
      const psym = d.name ? this.newSym({ name: d.name, type: t, kind: 'param', tok: d.tok, wasArray }) : null;
      // plage « int argc » (type + nom) pour les avertissements, comme gcc
      if (psym && d.tok && pt.line === d.tok.line && this.prev.line === d.tok.line) psym.declLoc = { file: d.tok.file, line: d.tok.line, col: d.tok.col, ecol: this.prev.ecol, rcol: pt.col };
      if (d.name) {
        if (this.scope.vars.has(d.name)) this.err(d.tok, `Deux paramètres s'appellent « ${d.name} ».`, `redefinition of parameter '${d.name}'`);
        this.scope.vars.set(d.name, { kind: 'var', sym: psym });
      }
      params.push({ type: t, name: d.name, tok: d.tok || L(pt), wasArray, sym: psym });
      if (this.accept(',')) continue;
      if (!this.is(')')) this.err(L(this.tok), `Dans la liste des paramètres, il manque une virgule ou la parenthèse fermante ${tokDescFr(this.tok)}.`, `expected ';', ',' or ')' ${tokDescGcc(this.tok)}`);
      this.next();
      break;
    }
    const sc = this.popScope();
    const ft = T.func(ret, params, variadic, true);
    ft.paramScopeTags = sc.tags;
    return ft;
  }
  /* type-name (pour sizeof, cast, littéral composé) */
  typeName() {
    const st = this.tok;
    const bt = this.declspec(null);
    if (!bt) this.err(L(st), `On attend un type ${tokDescFr(st)}.`, `expected specifier-qualifier-list ${tokDescGcc(st)}`);
    const d = this.declarator(bt, true);
    if (d.name) this.err(d.tok, `Un nom (« ${d.name} ») n'a rien à faire dans un type entre parenthèses.`, `expected ')' before '${d.name}'`);
    return d.type;
  }

  unknownTypeName(t) {
    const name = t.s;
    const sh = CC.SYS_HEADER && CC.SYS_HEADER.types[name];
    if (sh) this.err(L(t), `Type inconnu « ${name} » : il manque « #include <${sh}> » en haut du fichier.`, `unknown type name '${name}'`);
    const hdr = HEADER_OF_TYPE[name];
    if (hdr) {
      this.enote(L(t), `« ${name} » est défini dans l'en-tête <${hdr}> : as-tu oublié « #include <${hdr}> » ?`, `'${name}' is defined in header '<${hdr}>'; did you forget to '#include <${hdr}>'?`);
      this.err(L(t), `Type inconnu « ${name} » : il faut inclure <${hdr}> en haut du fichier.`, `unknown type name '${name}'`);
    }
    if (name === 'string' || name === 'String') this.err(L(t), `Le type « ${name} » n'existe pas en C : une chaîne est un tableau de char (« char s[50] ») ou un pointeur « char * ».`, `unknown type name '${name}'`);
    if (name === 'boolean' || name === 'Boolean') this.err(L(t), `Le type « ${name} » n'existe pas en C : utilise « bool » (avec #include <stdbool.h>) ou « int ».`, `unknown type name '${name}'`);
    const sug = this.fuzzySuggest(name, 'type');
    this.err(L(t), `Type inconnu « ${name} »${sug ? ` : faute de frappe ? Tu voulais sans doute « ${sug} » (le C distingue majuscules et minuscules)` : ' : ce type n\'est déclaré nulle part (oubli d\'un typedef ou d\'un #include ?)'}.`,
      `unknown type name '${name}'${sug ? `; did you mean '${sug}'?` : ''}`, sug ? { fixit: sug } : undefined);
  }

  /* ---------- déclarations ---------- */
  // Déclaration (globale ou locale). Renvoie la liste des instructions d'initialisation (locales).
  declaration(isGlobal) {
    const startTok = this.tok;
    const attr = {};
    let bt = this.declspec(attr);
    if (!bt) {
      if (isGlobal && this.isIdent() && this.isAt(1, '(')) {
        this.warn(L(this.tok), 'implicit-int', `Type de retour manquant : gcc suppose « int ». Écris « int ${this.tok.s}(…) ».`, 'return type defaults to \'int\'');
        bt = this.T.int;
      } else {
        const t = this.tok;
        if (isGlobal && this.isIdent(t) && (this.peek(1).k === 'id' || this.isAt(1, '*'))) this.unknownTypeName(t);
        if (isGlobal && this.isIdent(t)) this.err(L(t), `« ${t.s} » est inconnu ici : en dehors des fonctions on ne peut écrire que des déclarations (types, variables globales, fonctions).`, `expected '=', ',', ';', 'asm' or '__attribute__' ${tokDescGcc(this.peek(1))}`);
        if (t.k === 'p' && t.s === '}') this.err(L(t), 'Accolade fermante « } » en trop : elle ne ferme aucun bloc (compte tes accolades).', `expected identifier or '(' before '}' token`);
        this.err(L(t), `On attend une déclaration ${tokDescFr(t)}.`, `expected identifier or '(' ${tokDescGcc(t)}`);
      }
    }
    if (this.is(';')) {
      this.next();
      if (!attr.defined && !(isAgg(bt) || bt.enumTag)) this.warn(L(startTok), 'pedantic', 'Cette déclaration ne déclare rien (type seul sans nom).', 'useless type name in empty declaration');
      return [];
    }
    const out = [];
    let first = true;
    for (;;) {
      const d = this.declarator(bt, false);
      const afterDeclarator = this.p;
      if (this.o.Wvla && !this.sys) this.warnVLA(d, startTok);
      if (attr.sc === 'typedef') {
        this.declareTypedef(d);
      } else if (d.type.k === 'func') {
        if (this.is('{')) {
          if (!isGlobal) this.err(d.tok, `On ne peut pas définir la fonction « ${d.name} » à l'intérieur d'une autre fonction : il manque sûrement une accolade « } » pour fermer « ${this.fn.name} » (ouverte ligne ${this.fn.line}).`, 'expected declaration or statement at end of input', { relatedLine: this.fn.line });
          if (!first) this.err(d.tok, 'Définition de fonction inattendue après une virgule.', `expected ';' before '{' token`);
          this.funcDef(attr, d);
          return out;
        }
        this.declareFunc(d, attr, false);
      } else if (isGlobal) {
        this.globalVar(d, attr);
      } else {
        const st = this.localVar(d, attr);
        if (st) out.push(st);
      }
      first = false;
      if (this.accept(',')) continue;
      if (d.type.k === 'func' && this.is('{') === false && isGlobal && ((this.isTypeStart() && this.tok.line > this.prev.line) || this.tok.k === 'eof')) {
        // « int f(void) » suivi d'une ligne : probablement un « ; » oublié après un prototype.
        // gcc lit alors les déclarations suivantes comme des paramètres « à l'ancienne » (K&R) de f,
        // jusqu'à la première accolade : c'est là qu'il signale l'erreur, « dans la fonction f ».
        let k = this.p, depth = 0, decls = 0, declStart = this.p;
        for (; k < this.toks.length; k++) {
          const t = this.toks[k];
          if (t.k === 'eof') break;
          if (t.k !== 'p') continue;
          if (t.s === '(' || t.s === '[') depth++;
          else if (t.s === ')' || t.s === ']') depth--;
          else if (depth === 0 && t.s === ';') { decls++; declStart = k + 1; }
          else if (depth === 0 && (t.s === '{' || t.s === '=')) break;
        }
        const at = this.toks[k];
        const fr = `Il manque sans doute un point-virgule « ; » à la fin du prototype de « ${d.name} » (ligne ${d.tok.line}${d.tok.file !== at.file ? ' de ' + d.tok.file : ''}) : gcc a pris la suite pour la définition de « ${d.name} » et ne s'y retrouve qu'ici.`;
        if (at.s === '=' && at.k === 'p') {
          const nm = this.toks[k - 1] && this.toks[k - 1].k === 'id' ? this.toks[k - 1].s : '?';
          this.err(L(this.toks[declStart]), fr, `parameter '${nm}' is initialized`, { func: d.name });
        }
        if (at.k === 'eof') {
          if (decls && d.type.proto) this.err(d.tok, fr, 'old-style parameter declarations in prototyped function definition', { func: d.name });
          this.err(Object.assign(L(at), { line: at.eofLine || at.line }), fr, 'expected \'{\' at end of input', { func: d.name, noCol: true });
        }
        this.err(L(at), fr, `expected '=', ',', ';', 'asm' or '__attribute__' ${tokDescGcc(at)}`, { func: d.name });
      }
      this.expectSemiAfterDecl(this.p > afterDeclarator);
      break;
    }
    return out;
  }
  // -Wvla : un avertissement par dimension variable, placé (comme gcc) sur le début de la déclaration
  warnVLA(d, startTok) {
    const dims = (t) => { let n = 0; for (let ty = t; ty && ty.k === 'array'; ty = ty.of) if (ty.vla && ty.vla.e) n++; return n; };
    const one = (name, n) => { for (let i = 0; i < n; i++) this.diag(this.o.Werror ? 'error' : 'warning', L(startTok), `« ${name} » est un tableau à taille variable (VLA) : sa taille n'est connue qu'à l'exécution.`, `ISO C90 forbids variable length array '${name}' [${this.o.Werror ? '-Werror=' : '-W'}vla]`, { flag: 'vla', werror: !!this.o.Werror }); };
    if (d.type.k === 'func') { for (const pa of d.type.params || []) one(pa.name, dims(pa.wasArray || pa.type)); }
    else one(d.name, dims(d.type));
  }
  declareTypedef(d) {
    if (!d.name) return;
    const ex = this.scope.vars.get(d.name);
    const ty = (d.type.k === 'struct' || d.type.k === 'union' || d.type.k === 'int' || d.type.k === 'float' || d.type.k === 'void')
      ? CC.derive(d.type, { td: d.name }) : Object.assign({}, d.type, { td: d.name });
    if (ex) {
      if (ex.kind === 'typedef' && CC.sameType(ex.type, d.type)) return;
      if (ex.kind === 'typedef') this.err(d.tok, `Le type « ${d.name} » est redéfini avec un autre type.`, `conflicting types for '${d.name}'; have '${CC.gccType(d.type)}'`);
      this.err(d.tok, `« ${d.name} » est déjà utilisé (variable ou fonction) dans cette portée.`, `'${d.name}' redeclared as different kind of symbol`);
    }
    this.scope.vars.set(d.name, { kind: 'typedef', type: ty, tok: d.tok });
  }
  declareFunc(d, attr, defining) {
    const name = d.name;
    const g = this.scopes[0].vars.get(name);
    const local = this.scopes.length > 1 ? this.scope.vars.get(name) : null;
    let sym = (g && g.kind === 'var' && g.sym.kind === 'func') ? g.sym : null;
    if (local && local.kind === 'var' && local.sym.kind !== 'func') this.err(d.tok, `« ${name} » est déjà une variable dans cette portée.`, `'${name}' redeclared as different kind of symbol`);
    if (g && !(g.kind === 'var' && g.sym.kind === 'func')) {
      this.enote(g.tok || (g.sym && g.sym.tok), 'Déclaration précédente ici.', `previous declaration of '${name}'`);
      this.err(d.tok, `« ${name} » est déjà déclaré comme ${g.kind === 'typedef' ? 'type' : 'variable'} : une fonction ne peut pas porter le même nom.`, `'${name}' redeclared as different kind of symbol`);
    }
    if (sym) {
      const ot = sym.type;
      if (!CC.sameType(ot, d.type) && !(sym.lib && !this.tu.usedHeaders.has(sym.header) && !sym.declaredByUser)) {
        if (sym.implicit) {
          this.enote(sym.tok, `« ${name} » a d'abord été utilisée sans déclaration (gcc a supposé « int ${name}() »).`, `previous implicit declaration of '${name}' with type '${CC.gccType(ot)}'`);
          this.err(d.tok, `Types incompatibles pour « ${name} » : la fonction est utilisée (ligne ${sym.tok.line}) avant d'être déclarée. Place sa définition ou son prototype AVANT main.`, `conflicting types for '${name}'; have '${CC.gccType(d.type)}'`);
        }
        this.enote(sym.tok, `Déclaration précédente : ${CC.typeStr(ot)}.`, `previous ${sym.defined ? 'definition' : 'declaration'} of '${name}' with type '${CC.gccType(ot)}'`);
        this.err(d.tok, `La fonction « ${name} » est déclarée deux fois avec des types différents (le prototype et la définition doivent être identiques).`, `conflicting types for '${name}'; have '${CC.gccType(d.type)}'`);
      }
      if (defining && sym.defined && !sym.lib) {
        this.enote(sym.tok, 'Première définition ici.', `previous definition of '${name}' with type '${CC.gccType(ot)}'`);
        this.err(d.tok, `La fonction « ${name} » est définie deux fois.`, `redefinition of '${name}'`);
      }
      if (defining || !sym.type.proto) sym.type = d.type;
      if (!this.sys) { sym.declaredByUser = true; if (sym.lib && defining) { sym.lib = false; sym.userOverride = true; } }
    } else {
      sym = this.newSym({ name, type: d.type, kind: 'func', tok: d.tok, static: attr.sc === 'static', lib: this.sys, header: this.sysHeader, declaredByUser: !this.sys });
      this.tu.syms.push(sym);
      this.scopes[0].vars.set(name, { kind: 'var', sym });
    }
    if (local === null && this.scopes.length > 1) this.scope.vars.set(name, { kind: 'var', sym });
    if (attr.sc === 'static') sym.static = true;
    if (attr.noreturn) sym.noreturn = true;
    if (defining) { sym.defined = true; sym.tok = d.tok; sym.lib = false; }
    if (name === 'main') this.checkMain(d, sym);
    return sym;
  }
  checkMain(d, sym) {
    const t = d.type;
    if (!(isInt(t.ret) && t.ret.name === 'int')) this.warn(d.tok, 'main', `main doit renvoyer un int (« int main(void) »), pas ${CC.typeStr(t.ret)} : la valeur renvoyée est le code de retour du programme.`, `return type of 'main' is not 'int'`);
    if (t.proto && t.params.length !== 0 && t.params.length !== 2) this.warn(d.tok, 'main', 'main prend soit aucun paramètre « (void) », soit deux « (int argc, char *argv[]) ».', `'main' takes only zero or two arguments`);
    if (t.proto && t.params.length === 2) {
      if (!isInt(t.params[0].type)) this.warn(d.tok, 'main', 'Le premier paramètre de main (argc) doit être un int.', `first argument of 'main' should be 'int'`);
      const a = t.params[1].type;
      if (!(isPtr(a) && isPtr(a.to) && a.to.to.isChar)) this.warn(d.tok, 'main', 'Le second paramètre de main (argv) doit être de type char *argv[] (ou char **argv).', `second argument of 'main' should be 'char **'`);
    }
    sym.isMain = true;
  }
  globalVar(d, attr) {
    const name = d.name;
    let ty = d.type;
    const g = this.scopes[0].vars.get(name);
    const isExtern = attr.sc === 'extern';
    let sym;
    if (g) {
      if (g.kind !== 'var' || g.sym.kind === 'func') {
        this.err(d.tok, `« ${name} » est déjà déclaré comme ${g.kind === 'typedef' ? 'type' : 'fonction'}.`, `'${name}' redeclared as different kind of symbol`);
      }
      sym = g.sym;
      if (!CC.sameType(CC.unqual(sym.type), CC.unqual(ty))) {
        this.enote(sym.tok, `Déclaration précédente avec le type ${CC.typeStr(sym.type)}.`, `previous declaration of '${name}' with type '${CC.gccType(sym.type)}'`);
        this.err(d.tok, `La variable globale « ${name} » est déclarée deux fois avec des types différents.`, `conflicting types for '${name}'; have '${CC.gccType(ty)}'`);
      }
      if (ty.k === 'array' && ty.n != null && sym.type.n == null) sym.type = ty;
    } else {
      sym = this.newSym({ name, type: ty, kind: 'global', tok: d.tok, static: attr.sc === 'static', extern: isExtern, lib: this.sys });
      this.scopes[0].vars.set(name, { kind: 'var', sym });
      this.tu.syms.push(sym);
      this.tu.globals.push(sym);
    }
    if (!isExtern) sym.tentative = true;
    if (attr.sc === 'static') sym.static = true;
    if (this.is('=')) {
      const eq = this.next();
      if (sym.init) {
        this.enote(sym.initTok, 'Première définition ici.', `previous definition of '${name}' with type '${CC.gccType(sym.type)}'`);
        this.err(d.tok, `La variable globale « ${name} » est initialisée deux fois.`, `redefinition of '${name}'`);
      }
      if (isExtern) this.warn(d.tok, 'pedantic', `« ${name} » est déclaré extern et initialisé : le extern est inutile.`, `'${name}' initialized and declared 'extern'`);
      if (ty.vm) this.err(d.tok, 'Un tableau à taille variable ne peut pas être global.', `variably modified '${name}' at file scope`);
      const r = this.initializer(sym.type, d, true);
      if (r.type !== sym.type) sym.type = r.type;
      sym.init = r.list; sym.initTok = d.tok; sym.extern = false; sym.defined = true; sym.initZero = r.zero;
      void eq;
    } else if (!isExtern) {
      if (ty.vm) this.err(d.tok, 'Un tableau à taille variable ne peut pas être global : sa taille doit être une constante.', `variably modified '${name}' at file scope`);
      sym.defined = true; sym.extern = false;
    }
    if (sym.defined && !isExtern) this.checkComplete(sym, d.tok, true);
  }
  // structure du système jamais définie : l'en-tête qui manque
  tagHeader(t) { const h = t.tag && CC.SYS_HEADER && CC.SYS_HEADER.tags[t.tag]; return h ? `il manque « #include <${h}> » en haut du fichier.` : ''; }
  checkComplete(sym, tok, isGlobal) {
    const t = sym.type;
    if (isAgg(t) && !t.complete) this.err(tok, `La variable « ${sym.name} » a le type ${CC.typeStr(t)}, qui n'est pas encore défini (taille inconnue)` + (this.tagHeader(t) ? ' : ' + this.tagHeader(t) : '. Définis la structure avant, ou utilise un pointeur.'), `storage size of '${sym.name}' isn't known`);
    if (isVoid(t)) this.err(tok, `La variable « ${sym.name} » est déclarée void : void n'est pas un type de variable (seulement de fonction ou de pointeur void *).`, `variable or field '${sym.name}' declared void`);
    if (t.k === 'array' && t.n == null && !t.vla && !(isGlobal && sym.tentative)) this.err(tok, `La taille du tableau « ${sym.name} » est manquante : écris-la entre crochets ou initialise le tableau.`, `array size missing in '${sym.name}'`);
    if (t.k === 'array' && t.n == null && !t.vla && isGlobal && !sym.init) {
      this.warn(tok, 'pedantic', `Tableau « ${sym.name} » sans taille : gcc lui donne 1 case.`, `array '${sym.name}' assumed to have one element`);
      sym.type = this.T.array(t.of, 1);
    }
  }
  localVar(d, attr) {
    const name = d.name;
    const ex = this.scope.vars.get(name);
    if (ex) {
      const prevTok = ex.tok || (ex.sym && ex.sym.tok);
      if (ex.kind === 'var' && ex.sym.kind === 'param' && this.scope.isFnBody) {
        this.enote(prevTok, 'Paramètre déclaré ici.', `previous definition of '${name}' with type '${CC.gccType(ex.sym.type)}'`);
        this.err(d.tok, `« ${name} » est déjà un paramètre de la fonction : on ne peut pas redéclarer une variable du même nom au début du corps.`, `'${name}' redeclared as different kind of symbol`);
      }
      if (!(attr.sc === 'extern' && ex.kind === 'var' && ex.sym.extern)) {
        const same = ex.kind === 'var' && CC.sameType(ex.sym.type, d.type);
        this.enote(prevTok, `Première déclaration de « ${name} » ici.`, `previous declaration of '${name}' with type '${CC.gccType(ex.sym ? ex.sym.type : ex.type)}'`);
        if (same) this.err(d.tok, `La variable « ${name} » est déclarée deux fois dans le même bloc. Pour changer sa valeur, écris simplement « ${name} = … ; » sans répéter le type.`, `redeclaration of '${name}' with no linkage`);
        this.err(d.tok, `« ${name} » est déjà déclaré dans ce bloc (avec un autre type).`, `conflicting types for '${name}'; have '${CC.gccType(d.type)}'`);
      }
    }
    if (attr.sc === 'extern') {
      const g = this.scopes[0].vars.get(name);
      let sym = g && g.kind === 'var' ? g.sym : null;
      if (!sym) {
        sym = this.newSym({ name, type: d.type, kind: 'global', tok: d.tok, extern: true });
        this.scopes[0].vars.set(name, { kind: 'var', sym }); this.tu.syms.push(sym); this.tu.globals.push(sym);
      }
      this.scope.vars.set(name, { kind: 'var', sym });
      if (this.is('=')) this.err(d.tok, `Une variable « extern » locale ne peut pas être initialisée.`, `'${name}' has both 'extern' and initializer`);
      return null;
    }
    if (attr.sc === 'static') {
      const sym = this.newSym({ name, type: d.type, kind: 'global', tok: d.tok, static: true, staticLocal: true, fnName: this.fn.name, defined: true });
      if (d.type.vm) this.err(d.tok, `Un tableau à taille variable ne peut pas être « static ».`, `storage size of '${name}' isn't constant`);
      this.scope.vars.set(name, { kind: 'var', sym });
      this.tu.globals.push(sym); this.tu.syms.push(sym);
      this.fn.statics.push(sym);
      if (this.accept('=')) {
        const r = this.initializer(sym.type, d, true);
        sym.type = r.type; sym.init = r.list; sym.initZero = r.zero;
      }
      this.checkComplete(sym, d.tok, false);
      return null;
    }
    const sym = this.newSym({ name, type: d.type, kind: 'local', tok: d.tok, register: attr.register, depth: this.scopes.length, fnName: this.fn.name });
    this.fn.locals.push(sym);
    let init = null, zero = false;
    if (this.is('=')) {
      const eqTok = this.next();
      if (d.type.vm && d.type.k === 'array') this.err(L(eqTok), `Un tableau à taille variable (VLA) ne peut pas être initialisé avec « = { … } » : remplis-le avec une boucle.`, 'variable-sized object may not be initialized except with an empty initializer');
      // la variable est visible dans son propre initialiseur (int x = x;) : comme en C
      this.scope.vars.set(name, { kind: 'var', sym });
      const savedUses = this.curUses; this.curUses = [];
      const r = this.initializer(sym.type, d, false);
      // gcc situe une lecture fautive dans une initialisation sur le nom de la variable déclarée
      for (const u of this.curUses) if (!u.fullLoc) u.fullLoc = L(d.tok);
      // « int m = t[0]; » (case lue telle quelle, sans conversion) : idem pour une case de tableau / un champ
      if (r.list && r.list.length === 1 && r.list[0].expr && r.list[0].expr.aggRoot && !r.list[0].expr.directLoc) r.list[0].expr.directLoc = L(d.tok);
      if (savedUses) savedUses.push(...this.curUses);
      this.curUses = savedUses;
      sym.type = r.type; init = r.list; zero = r.zero;
      sym.hasInit = true;
    } else this.scope.vars.set(name, { kind: 'var', sym });
    this.checkComplete(sym, d.tok, false);
    if (sym.type.vm) this.fn.hasVLA = true;
    return { op: 'decl', sym, init, zero, loc: d.tok, line: d.tok.line };
  }

  /* ---------- initialiseurs ---------- */
  // Renvoie { list: [{off, type, expr} | {off, bytes, size}], zero, type }
  initializer(type, d, isStatic) {
    const out = [];
    let ty = type;
    const startTok = this.tok;
    this.initCtx = { name: d.name, isStatic };
    this.initBraceLoc = L(this.tok);
    this.braceWarned = false;
    if (ty.k === 'array' && ty.n == null && !ty.vla) {
      // taille déduite de l'initialiseur
      let n;
      if (this.tok.k === 'str' && ty.of.isChar) {
        const s = this.strLit();
        n = s.bytes.length;
        out.push({ off: 0, bytes: s.bytes, size: n, node: s });
      } else if (this.is('{') && this.isStrInBraces(ty)) {
        this.next();
        const s = this.strLit();
        this.accept(',');
        this.expect('}');
        n = s.bytes.length;
        out.push({ off: 0, bytes: s.bytes, size: n, node: s });
      } else {
        if (!this.is('{')) this.err(L(this.tok), `Un tableau sans taille doit être initialisé avec des accolades { … } (ou une chaîne entre guillemets pour un tableau de char).`, 'invalid initializer');
        this.next();
        n = this.initBraced(ty, 0, out, true);
        this.expect('}');
      }
      ty = this.T.array(ty.of, n);
      if (CC.qual && type.cnst) ty = CC.qual(ty, true);
      return { list: out, zero: true, type: ty };
    }
    if (this.is('{')) {
      this.next();
      if (isScalar(ty) && this.is('}')) { this.next(); out.push({ off: 0, type: ty, expr: this.zeroNode(ty) }); return { list: out, zero: true, type: ty }; }
      this.initBraced(ty, 0, out, true);
      this.expect('}');
      return { list: out, zero: true, type: ty };
    }
    if (ty.k === 'array') {
      if (this.tok.k === 'str' && ty.of.isChar) {
        const s = this.strLit();
        this.strIntoArray(ty, 0, s, out);
        return { list: out, zero: true, type: ty };
      }
      const e = this.assign();
      this.err(e.loc, `Un tableau ne s'initialise pas avec une simple valeur : utilise des accolades, ex. « = {${e.op === 'num' ? e.v : '…'}} »${ty.of.isChar ? ' ou une chaîne entre guillemets' : ''}.`, 'invalid initializer');
    }
    void startTok;
    const ist = this.tok;
    const e = this.assign();
    out.push({ off: 0, type: ty, expr: this.convAssign(ty, e, { kind: 'init', loc: e.loc, start: L(ist) }) });
    return { list: out, zero: false, type: ty };
  }
  isStrInBraces(ty) { return ty.of && ty.of.isChar && this.peek(1).k === 'str' && (this.isAt(2, '}') || (this.isAt(2, ',') && this.isAt(3, '}'))); }
  zeroNode(ty) { return { op: 'num', type: ty, v: isFlt(ty) ? 0 : (isPtr(ty) ? 0 : 0), loc: L(this.tok) }; }
  strIntoArray(ty, off, s, out) {
    const n = ty.n;
    let bytes = s.bytes;
    if (n != null && bytes.length - 1 > n) {
      this.warn(s.loc, 'excess', `La chaîne ${s.text || ''} (${bytes.length - 1} caractères + '\\0') est trop longue pour le tableau de ${n} char : elle sera tronquée.`, "initializer-string for array of 'char' is too long");
    }
    if (n != null && bytes.length > n) bytes = bytes.slice(0, n);
    out.push({ off, bytes, size: n, node: s });
  }
  // Initialiseur entre accolades (on est juste après « { »). Renvoie le nombre d'éléments (tableaux).
  initBraced(ty, off, out, top) {
    if (ty.k === 'array') {
      const es = ty.of.size;
      let idx = 0, max = 0;
      if (ty.of.isChar && this.tok.k === 'str' && (this.isAt(1, '}') || (this.isAt(1, ',') && this.isAt(2, '}')))) {
        const s = this.strLit(); this.strIntoArray(ty, off, s, out); this.accept(',');
        return s.bytes.length;
      }
      while (!this.is('}')) {
        if (this.is('[')) {
          const lb = this.next();
          idx = Number(this.constExpr('designator'));
          if (idx < 0 || (ty.n != null && idx >= ty.n)) this.err(L(lb), `Indice ${idx} hors du tableau (indices valides : 0 à ${ty.n - 1}).`, 'array index in initializer exceeds array bounds');
          this.expect(']');
          if (this.is('[') || this.is('.')) { this.designated(ty.of, off + idx * es, out); }
          else { this.expect('='); this.initElem(ty.of, off + idx * es, out); }
        } else if (ty.n != null && idx >= ty.n) {
          const t = this.tok;
          this.warn(L(t), 'excess', `Trop de valeurs : le tableau${this.initCtx.name ? ' « ' + this.initCtx.name + ' »' : ''} n'a que ${ty.n} case${ty.n > 1 ? 's' : ''}, les valeurs en trop sont ignorées.`, 'excess elements in array initializer');
          this.note(L(t), '', `(near initialization for '${this.initCtx.name}')`);
          this.skipInitializer();
        } else this.initElem(ty.of, off + idx * es, out, top && isAgg(ty.of) || (top && ty.of.k === 'array'));
        idx++; max = Math.max(max, idx);
        if (!this.accept(',')) break;
      }
      return max;
    }
    if (isAgg(ty)) {
      if (!ty.complete) this.err(this.lastTag || L(this.tok), `Impossible d'initialiser ${CC.typeStr(ty)} : ` + (this.tagHeader(ty) || 'la structure n\'est pas définie.'), `variable '${this.initCtx.name}' has initializer but incomplete type`);
      let fi = 0;
      const fields = ty.fields;
      let count = 0;
      while (!this.is('}')) {
        if (this.is('.')) {
          this.next();
          const nt = this.tok;
          if (!this.isIdent(nt)) this.err(L(nt), 'Après « . » il faut un nom de champ.', `expected identifier ${tokDescGcc(nt)}`);
          this.next();
          fi = fields.findIndex((f) => f.name === nt.s);
          if (fi < 0) this.memberError(ty, nt);
          const f = fields[fi];
          if (this.is('[') || this.is('.')) this.designated(f.type, off + f.offset, out);
          else { this.expect('='); this.initElem(f.type, off + f.offset, out); }
        } else if (fi >= fields.length || (ty.k === 'union' && count > 0)) {
          const t = this.tok;
          this.warn(L(t), 'excess', `Trop de valeurs : ${CC.typeStr(ty)} n'a que ${fields.length} champ${fields.length > 1 ? 's' : ''}.`, `excess elements in ${ty.k} initializer`);
          this.note(L(t), '', `(near initialization for '${this.initCtx.name}')`);
          this.skipInitializer();
        } else {
          const f = fields[fi];
          this.initElem(f.type, off + f.offset, out);
        }
        fi++; count++;
        if (!this.accept(',')) break;
      }
      if (ty.k === 'struct' && count > 0 && count < fields.length && fi < fields.length && !this.prevDesignated) {
        this.warn(L(this.tok), 'missing-field-initializers', `Le champ « ${fields[fi].name} » n'est pas initialisé (il vaudra 0).`, `missing initializer for field '${fields[fi].name}' of '${CC.gccType(ty)}'`);
      }
      return count;
    }
    // scalaire entre accolades
    if (this.is('}')) { out.push({ off, type: ty, expr: this.zeroNode(ty) }); return 1; }
    this.initElem(ty, off, out);
    if (this.accept(',') && !this.is('}')) {
      this.warn(L(this.tok), 'excess', 'Trop de valeurs pour une variable simple.', 'excess elements in scalar initializer');
      while (!this.is('}')) { this.skipInitializer(); if (!this.accept(',')) break; }
    }
    return 1;
  }
  designated(ty, off, out) {
    // désignateurs imbriqués : .a.b = …, [1][2] = …
    for (;;) {
      if (this.accept('.')) {
        const nt = this.next();
        const f = isAgg(ty) ? ty.fields.find((x) => x.name === nt.s) : null;
        if (!f) this.memberError(ty, nt);
        off += f.offset; ty = f.type;
      } else if (this.accept('[')) {
        const i = Number(this.constExpr('designator'));
        this.expect(']');
        if (ty.k !== 'array') this.err(L(this.prev), 'Désignateur [ ] utilisé sur autre chose qu\'un tableau.', 'array index in non-array initializer');
        off += i * ty.of.size; ty = ty.of;
      } else break;
    }
    this.expect('=');
    this.initElem(ty, off, out);
  }
  skipInitializer() {
    if (this.accept('{')) { let depth = 1; while (depth && this.tok.k !== 'eof') { const t = this.next(); if (t.s === '{') depth++; else if (t.s === '}') depth--; } return; }
    this.assign();
  }
  // Un élément d'initialiseur à la position (ty, off)
  initElem(ty, off, out, warnBraces) {
    if (this.is('{')) {
      this.next();
      this.initBraced(ty, off, out, false);
      this.expect('}');
      return;
    }
    if (ty.k === 'array' && ty.of.isChar && this.tok.k === 'str') { const s = this.strLit(); this.strIntoArray(ty, off, s, out); return; }
    if (ty.k === 'array' || isAgg(ty)) {
      if (warnBraces && !this.braceWarned) {
        this.braceWarned = true;
        this.warn(this.initBraceLoc || L(this.tok), 'missing-braces', 'Accolades manquantes : pour un tableau à 2 dimensions (ou un tableau de structures), mets chaque ligne entre accolades, ex. {{1, 2}, {3, 4}}.', 'missing braces around initializer');
      }
      if (isAgg(ty)) {
        const e = this.assign();
        const ev = this.rval(e);
        if (isAgg(ev.type) && CC.sameType(CC.unqual(ev.type), CC.unqual(ty))) { out.push({ off, type: ty, expr: ev }); return; }
        this.initElided(ty, off, out, { e });
        return;
      }
      this.initElided(ty, off, out, null);
      return;
    }
    const ist = this.tok;
    const e = this.assign();
    out.push({ off, type: ty, expr: this.convAssign(ty, e, { kind: 'init', loc: e.loc, start: L(ist) }) });
  }
  // Élision d'accolades : on consomme autant de valeurs que l'agrégat en contient
  initElided(ty, off, out, pending) {
    const more = () => this.is(',') && !this.isAt(1, '}') && !this.isAt(1, '[') && !this.isAt(1, '.');
    const leaf = (lt, loff) => {
      if (pending && pending.e) {
        const e = pending.e; pending.e = null;
        if (lt.k === 'array' && lt.of.isChar && e.op === 'str') { this.strIntoArray(lt, loff, e, out); return; }
        if (lt.k === 'array' || isAgg(lt)) { this.initElided(lt, loff, out, { e }); return; }
        out.push({ off: loff, type: lt, expr: this.convAssign(lt, e, { kind: 'init', loc: e.loc }) });
        return;
      }
      if (lt.k === 'array' && lt.of.isChar && this.tok.k === 'str') { const s = this.strLit(); this.strIntoArray(lt, loff, s, out); return; }
      if (this.is('{')) { this.next(); this.initBraced(lt, loff, out, false); this.expect('}'); return; }
      if (lt.k === 'array' || isAgg(lt)) { this.initElided(lt, loff, out, null); return; }
      const ist = this.tok;
      const e = this.assign();
      out.push({ off: loff, type: lt, expr: this.convAssign(lt, e, { kind: 'init', loc: e.loc, start: L(ist) }) });
    };
    if (ty.k === 'array') {
      const n = ty.n == null ? 1 : ty.n;
      for (let i = 0; i < n; i++) {
        if (i > 0 || !pending || !pending.e) { if (i > 0) { if (!more()) break; this.next(); } }
        leaf(ty.of, off + i * ty.of.size);
      }
      return;
    }
    const fields = ty.k === 'union' ? ty.fields.slice(0, 1) : ty.fields;
    for (let i = 0; i < fields.length; i++) {
      if (i > 0) { if (!more()) break; this.next(); }
      leaf(fields[i].type, off + fields[i].offset);
    }
  }

  /* ---------- instructions ---------- */
  compound(fnBody) {
    const lb = this.expect('{');
    if (!fnBody) this.pushScope();
    else this.scope.isFnBody = true;
    const items = [];
    const scopeIdx = this.scopes.length;
    while (!this.is('}')) {
      if (this.tok.k === 'eof') {
        this.err(L(this.tok), `Le fichier se termine alors que l'accolade « { » ouverte ligne ${lb.line}${this.fn ? ` (fonction « ${this.fn.name} »)` : ''} n'est jamais fermée : il manque au moins une « } ».`, 'expected declaration or statement at end of input', { relatedLine: lb.line });
      }
      this.blockItem(items);
    }
    const rb = this.next();
    const sc = fnBody ? this.scope : this.popScope();
    void scopeIdx;
    return { op: 'block', items, loc: L(lb), line: lb.line, endLine: rb.line, endLoc: L(rb), scope: sc, hasVLA: items.some((s) => s.op === 'decl' && s.sym.type.vm) };
  }
  blockItem(items) {
    const t = this.tok;
    this.stmtLoc = L(t);
    if (this.isTypeStart(t) && !(this.isTypedefName(t) && this.isAt(1, ':'))) {
      const ds = this.declaration(false);
      for (const d of ds) items.push(d);
      return;
    }
    // « Int x = 3; » : type inconnu
    if (this.isIdent(t) && !this.lookup(t.s) && this.peek(1).k === 'id' && !CC.KEYWORDS.has(this.peek(1).s)) this.unknownTypeName(t);
    if (this.isIdent(t) && !this.lookup(t.s) && this.isAt(1, '*') && this.peek(2).k === 'id' && (this.isAt(3, '=') || this.isAt(3, ';') || this.isAt(3, ',') || this.isAt(3, '['))) this.unknownTypeName(t);
    items.push(this.stmt());
  }
  stmt() {
    const t = this.tok;
    const loc = L(t), line = t.line;
    if (t.k === 'p' && t.s === '{') return this.compound(false);
    if (t.k === 'p' && t.s === ';') { this.next(); return { op: 'empty', loc, line }; }
    if (t.k === 'id') {
      switch (t.s) {
        case 'if': {
          this.next();
          this.expect('(', 'Après « if », la condition s\'écrit entre parenthèses : if (condition).');
          const c = this.condition(this.fullExpr(), 'if');
          this.expect(')');
          this.fn.cond++;
          const then = this.body('if', t);
          let els = null;
          if (this.is('else')) {
            const et = this.next();
            els = this.body('else', et);
            this.checkIndent(et, els, 'else');
          } else this.checkIndent(t, then, 'if');
          this.fn.cond--;
          return { op: 'if', c, then, els, loc, line };
        }
        case 'else':
          this.err(loc, '« else » sans « if » correspondant : vérifie les accolades et le point-virgule juste avant (« if (…); » termine le if !).', "'else' without a previous 'if'");
          break;
        case 'while': {
          this.next();
          this.expect('(', 'Après « while », la condition s\'écrit entre parenthèses.');
          const lp = this.loopEnter();
          this.fn.header = lp;
          const c = this.condition(this.fullExpr(), 'while');
          this.fn.header = null;
          this.expect(')');
          this.fn.loops++;
          this.fn.cond++;
          const body = this.body('while', t);
          this.fn.cond--;
          this.fn.loops--;
          this.loopLeave();
          this.checkIndent(t, body, 'while');
          return { op: 'while', c, body, loc, line };
        }
        case 'do': {
          this.next();
          this.fn.loops++;
          const lp = this.loopEnter();
          this.fn.header = lp;
          const body = this.stmt();
          this.fn.header = null;
          this.fn.loops--;
          if (!this.is('while')) this.err(L(this.tok), 'Une boucle « do { … } » doit se terminer par « while (condition); ».', `expected 'while' ${tokDescGcc(this.tok)}`);
          this.next();
          this.expect('(');
          const c = this.condition(this.fullExpr(), 'while');
          this.loopLeave();
          this.expect(')');
          this.expect(';', 'Après « do { … } while (condition) » il faut un « ; ».');
          return { op: 'do', c, body, loc, line };
        }
        case 'for': {
          this.next();
          this.expect('(', 'Syntaxe : for (initialisation; condition; incrément).');
          this.pushScope();
          let init = null;
          if (this.isTypeStart()) {
            const ds = this.declaration(false);
            init = { op: 'block', items: ds, loc, line, noScope: true };
          } else if (!this.accept(';')) {
            const e = this.fullExpr();
            init = { op: 'expr', e: this.exprStmtCheck(e), loc: e.loc, line: e.loc.line };
            if (this.is(',')) this.next();
            if (!this.accept(';')) {
              if (this.is(')')) this.err(L(this.tok), 'Dans « for (…) » il faut deux points-virgules : for (init; condition; incrément).', `expected ';' before ')' token`);
              this.expect(';');
            }
          }
          let c = null, step = null;
          const lp = this.loopEnter();
          this.fn.header = lp;
          if (!this.is(';')) c = this.condition(this.fullExpr(), 'for');
          this.fn.header = null;
          this.fn.cond++;
          if (!this.is(';')) {
            if (this.is(')')) this.err(L(this.tok), 'Dans « for (…) » il faut deux points-virgules : for (init; condition; incrément).', `expected ';' before ')' token`);
            if (this.is(',')) this.err(L(this.tok), 'Dans « for (…) », les trois parties sont séparées par des points-virgules « ; », pas des virgules.', `expected ';' before ',' token`);
          }
          this.expect(';');
          if (!this.is(')')) step = this.exprStmtCheck(this.fullExpr(), true);
          if (this.is(';')) this.err(L(this.tok), 'Il y a un point-virgule en trop dans « for (…) » : il en faut exactement deux.', `expected ')' before ';' token`);
          this.expect(')');
          this.fn.loops++;
          if (this.is(';') && this.tok.line === this.prev.line) {
            this.hint(L(this.tok), 'Point-virgule juste après « for (…) » : la boucle a un corps VIDE, et le bloc en dessous ne sera exécuté qu\'une seule fois après la boucle. Est-ce voulu ?');
          }
          const body = this.body('for', t);
          this.fn.loops--;
          this.fn.cond--;
          this.loopLeave();
          const sc = this.popScope();
          this.checkIndent(t, body, 'for');
          return { op: 'for', init, c, step, body, loc, line, scope: sc };
        }
        case 'switch': {
          this.next();
          this.expect('(');
          let e = this.rval(this.fullExpr());
          if (!isInt(e.type)) this.err(e.loc, `Le switch ne fonctionne qu'avec des entiers (ou char), pas avec ${CC.typeStr(e.type)}${e.type.k === 'ptr' && e.type.to.isChar ? ' : pour comparer des chaînes, utilise strcmp() avec des if/else' : ''}.`, 'switch quantity not an integer');
          e = this.convArith(e, this.promote(e.type));
          this.expect(')');
          const sw = { op: 'switch', e, cases: [], dflt: null, loc, line };
          this.fn.switches.push(sw);
          this.fn.cond++;
          const body = this.stmt();
          this.fn.cond--;
          this.fn.switches.pop();
          sw.body = body;
          return sw;
        }
        case 'case': {
          this.next();
          const sw = this.fn.switches[this.fn.switches.length - 1];
          if (!sw) this.err(loc, '« case » en dehors d\'un switch.', 'case label not within a switch statement');
          const v = this.constExpr('case');
          let hi = null;
          if (this.accept('...')) hi = this.constExpr('case');
          if (!this.is(':')) this.err(L(this.tok), `Après « case ${v} » il faut deux-points « : »${this.is(';') ? ' (et non un point-virgule)' : ''}.`, `expected ':' ${tokDescGcc(this.tok)}`);
          this.next();
          const cv = this.wrapInt(BigInt(v), sw.e.type);
          const dup = sw.cases.find((c) => (c.hi == null ? c.v === cv : cv >= c.v && cv <= c.hi));
          if (dup) {
            this.enote(dup.loc, 'Première utilisation de cette valeur.', 'previously used here');
            this.err(loc, `La valeur ${v} apparaît dans deux « case » du même switch.`, 'duplicate case value');
          }
          const c = { op: 'case', v: cv, hi: hi == null ? null : this.wrapInt(BigInt(hi), sw.e.type), loc, line };
          sw.cases.push(c);
          c.body = this.labeledBody();
          return c;
        }
        case 'default': {
          this.next();
          const sw = this.fn.switches[this.fn.switches.length - 1];
          if (!sw) this.err(loc, '« default » en dehors d\'un switch.', "'default' label not within a switch statement");
          if (sw.dflt) {
            this.enote(sw.dflt.loc, 'Premier default ici.', "this is the first default label");
            this.err(loc, 'Deux « default » dans le même switch.', "multiple default labels in one switch");
          }
          this.expect(':');
          const c = { op: 'default', loc, line };
          sw.dflt = c;
          c.body = this.labeledBody();
          return c;
        }
        case 'break':
          this.next();
          if (!this.fn.loops && !this.fn.switches.length) this.err(loc, '« break » ne peut être utilisé que dans une boucle (for, while, do) ou un switch.', 'break statement not within loop or switch');
          this.expect(';');
          return { op: 'break', loc, line };
        case 'continue':
          this.next();
          if (!this.fn.loops) this.err(loc, '« continue » ne peut être utilisé que dans une boucle.', 'continue statement not within a loop');
          this.expect(';');
          return { op: 'continue', loc, line };
        case 'return': {
          this.next();
          const fn = this.fn;
          if (this.accept(';')) {
            if (!isVoid(fn.ret)) {
              this.warn(loc, 'return-type', `La fonction « ${fn.name} » doit renvoyer une valeur (${CC.typeStr(fn.ret)}) : écris « return valeur; ».`, "'return' with no value, in function returning non-void");
              this.note(fn.tok, 'Déclarée ici.', 'declared here');
            }
            fn.early = true;
            return { op: 'return', e: null, loc, line };
          }
          const rst = this.tok;
          let e = this.fullExpr();
          const rspan = { file: rst.file, line: rst.line, col: rst.col, eline: this.prev.line, ecol: this.prev.ecol };
          if (isVoid(fn.ret)) {
            if (!isVoid(e.type)) {
              this.warn(e.loc, 'return-type-void', `La fonction « ${fn.name} » est void : elle ne renvoie rien, « return » doit être seul (« return; »).`, "'return' with a value, in function returning void");
              this.note(fn.tok, 'Déclarée ici.', 'declared here');
            }
            this.expect(';');
            fn.early = true;
            return { op: 'return', e: this.rval(e), discard: true, loc, line };
          }
          const localAddr = this.checkReturnLocal(e);
          e = this.convAssign(fn.ret, e, { kind: 'return', loc: e.loc, span: rspan });
          // comme gcc : renvoyer l'adresse d'une variable locale renvoie en fait NULL
          if (localAddr && isPtr(e.type)) e = { op: 'comma', type: e.type, l: e, r: this.conv({ op: 'num', type: this.T.int, v: 0, loc: e.loc }, e.type, true), loc: e.loc };
          this.expect(';');
          fn.early = true;
          return { op: 'return', e, loc, line };
        }
        case 'goto': {
          this.next();
          this.fn.early = true;
          const nt = this.next();
          if (!this.isIdent(nt)) this.err(L(nt), 'Après « goto » il faut un nom d\'étiquette.', `expected identifier ${tokDescGcc(nt)}`);
          this.expect(';');
          const g = { op: 'goto', name: nt.s, loc, line };
          this.fn.gotos.push(g);
          return g;
        }
        default:
          if (this.isIdent(t) && this.isAt(1, ':') && !this.isAt(1, '::')) {
            this.next(); this.next();
            if (this.fn.labels.has(t.s)) this.err(loc, `L'étiquette « ${t.s} » est définie deux fois.`, `duplicate label '${t.s}'`);
            const lab = { op: 'label', name: t.s, loc, line, used: false };
            this.fn.labels.set(t.s, lab);
            lab.body = this.labeledBody();
            return lab;
          }
      }
    }
    const e = this.fullExpr();
    const st = { op: 'expr', e: this.exprStmtCheck(e), loc, line };
    if (!this.is(';')) {
      const nt = this.tok;
      if (nt.k === 'id' && nt.line === this.prev.line && e.op === 'var' && !CC.KEYWORDS.has(nt.s) && !this.lookup(e.sym ? e.sym.name : '')) {
        this.unknownTypeName(t);
      }
    }
    this.expect(';');
    return st;
  }
  labeledBody() {
    if (this.is('}')) {
      this.warn(L(this.tok), 'pedantic', 'Une étiquette (case, default…) doit être suivie d\'une instruction : ajoute « ; » ou « break; ».', 'label at end of compound statement');
      return { op: 'empty', loc: L(this.tok), line: this.tok.line };
    }
    if (this.isTypeStart() && !this.isTypedefName(this.tok)) {
      // C23 / gcc 13 : déclaration après une étiquette acceptée avec avertissement
      const items = [];
      this.blockItem(items);
      return { op: 'block', items, loc: items[0] ? items[0].loc : L(this.tok), line: this.tok.line, noScope: true };
    }
    return this.stmt();
  }
  // boucles en cours (pour savoir quelles affectations peuvent revenir par le « tour suivant »)
  loopEnter() { const lp = { id: ++this.fn.loopN }; this.fn.loopStack.push(lp); return lp; }
  loopLeave() { this.fn.loopStack.pop(); }
  body(kind, kwTok) {
    if (this.is(';') && (kind === 'if' || kind === 'else')) {
      const t = this.tok;
      this.warn(L(t), 'empty-body', `Point-virgule juste après « ${kind}${kind === 'if' ? ' (…)' : ''} » : le ${kind} ne contrôle RIEN (corps vide). La ligne suivante sera toujours exécutée.`, `suggest braces around empty body in an '${kind}' statement`);
    } else if (this.is(';') && kind === 'while' && this.tok.line === this.prev.line) {
      this.hint(L(this.tok), 'Point-virgule juste après « while (…) » : la boucle a un corps vide. Si la condition reste vraie, c\'est une boucle infinie !');
    }
    if (this.isTypeStart() && !this.isTypedefName(this.tok)) {
      this.err(L(this.tok), `Une déclaration ne peut pas être directement le corps d'un « ${kind} » : mets-la entre accolades { … }.`, `expected expression ${tokDescGcc(this.tok)}`);
    }
    const s = this.stmt();
    s.kwTok = kwTok;
    return s;
  }
  // -Wmisleading-indentation (règles de gcc 13 pour les cas courants)
  checkIndent(kw, body, kind) {
    if (!body || body.op === 'block' || !body.loc) return;
    const nt = this.tok;
    if (nt.k === 'eof' || (nt.k === 'p' && (nt.s === '}' || nt.s === ';')) || (nt.k === 'id' && nt.s === 'else')) return;
    const bt = body.loc;
    // colonne du premier jeton de la ligne d'un jeton
    const firstCol = (tok) => {
      let i = this.toks.indexOf(tok);
      if (i < 0) return tok.col;
      while (i > 0 && this.toks[i - 1].line === tok.line && this.toks[i - 1].file === tok.file) i--;
      return this.toks[i].col;
    };
    const gFirst = firstCol(kw);
    const semi = body.op === 'empty';
    let warn = false;
    if (nt.line === bt.line) {
      warn = kw.line < bt.line || (kw.line === bt.line && gFirst === kw.col);
    } else if (nt.line > bt.line) {
      if (firstCol(nt) < nt.col) return;
      if (semi && bt.line === kw.line) warn = nt.s === '{' || nt.col > gFirst;
      else if (!semi) warn = nt.col === bt.col && gFirst !== bt.col;
      else warn = firstCol(bt) !== bt.col && nt.col > gFirst;
    }
    if (!warn) return;
    const what = kind === 'if' ? 'ce « if »' : kind === 'else' ? 'ce « else »' : `cette boucle « ${kind} »`;
    let fr;
    if (semi) fr = `Le « ; » juste après « ${kind}${kind === 'else' ? '' : ' (…)'} » est le corps COMPLET de ${what} : ${kind === 'if' || kind === 'else' ? 'il ne contrôle rien' : 'la boucle tourne à vide'}. La ligne ${nt.line} ne fait pas partie de ${what}${kind === 'if' || kind === 'else' ? ' : elle s\'exécute toujours' : ' : elle s\'exécute une seule fois, APRÈS la boucle'}. Enlève ce « ; ».`;
    else fr = `Indentation trompeuse : sans accolades, ${what} ne contrôle QUE l'instruction de la ligne ${bt.line}. La ligne ${nt.line} est décalée comme si elle en faisait partie, mais elle s'exécute ${kind === 'if' || kind === 'else' ? 'dans tous les cas' : 'une seule fois, après la boucle'}. Ajoute des accolades { … }.`;
    this.warn(L(kw), 'misleading-indentation', fr, `this '${kind}' clause does not guard...`);
    this.note(L(nt), '', `...this statement, but the latter is misleadingly indented as if it were guarded by the '${kind}'`);
  }

  /* ---------- fonctions ---------- */
  funcDef(attr, d) {
    const sym = this.declareFunc(d, attr, true);
    const ft = d.type;
    const fn = { name: d.name, sym, tok: d.tok, line: d.tok.line, ret: ft.ret, locals: [], params: [], statics: [], labels: new Map(), gotos: [], loops: 0, switches: [], hasVLA: false, cond: 0, early: false, loopStack: [], loopN: 0, header: null, calls: [] };
    this.fn = fn;
    this.pushScope();
    if (ft.paramScopeTags) for (const [k, v] of ft.paramScopeTags) this.scope.tags.set(k, v);
    for (const p of ft.params) {
      if (!p.name) this.err(p.tok, 'Dans une définition de fonction, chaque paramètre doit avoir un nom.', 'parameter name omitted');
      const s = p.sym;
      if (isAgg(s.type) && !s.type.complete) this.err(p.tok, `Le paramètre « ${p.name} » a un type de structure non défini.`, `parameter ${fn.params.length + 1} ('${p.name}') has incomplete type`);
      this.scope.vars.set(p.name, { kind: 'var', sym: s });
      fn.params.push(s);
      if (s.type.vm) fn.hasVLA = true;
    }
    if (ft.ret.k === 'struct' && !ft.ret.complete) this.err(d.tok, `La fonction renvoie ${CC.typeStr(ft.ret)} qui n'est pas défini.`, 'return type is an incomplete type');
    const body = this.compound(true);
    this.popScope();
    // goto / étiquettes
    for (const g of fn.gotos) {
      const lab = fn.labels.get(g.name);
      if (!lab) this.err(g.loc, `L'étiquette « ${g.name} » utilisée par goto n'existe pas dans la fonction.`, `label '${g.name}' used but not defined`);
      lab.used = true; g.target = lab;
    }
    for (const lab of fn.labels.values()) if (!lab.used) this.warn(lab.loc, 'unused-label', `Étiquette « ${lab.name} » jamais utilisée.`, `label '${lab.name}' defined but not used`);
    const f = { name: d.name, sym, type: ft, params: fn.params, locals: fn.locals, statics: fn.statics, body, loc: d.tok, line: d.tok.line, endLine: body.endLine, hasVLA: fn.hasVLA, tu: this.file };
    sym.def = f;
    this.postFunction(f, fn);
    this.fn = null;
    this.tu.funcs.push(f);
  }
  postFunction(f, fn) {
    // gcc émet ces avertissements plus tard (après l'analyse de tout le fichier) : retours manquants
    // de toutes les fonctions, puis fonctions static inutilisées, puis valeurs non initialisées
    this.rtDiags = this.rtDiags || []; this.unDiags = this.unDiags || [];
    const a0 = this.diags.length;
    // retour manquant
    if (!isVoid(f.type.ret) && !f.sym.isMain && !this.alwaysReturns(f.body)) {
      this.warn(f.body.endLoc, 'return-type', `La fonction « ${f.name} » peut se terminer sans « return » : dans ce cas la valeur renvoyée est indéterminée. Ajoute un return à la fin (ou dans tous les cas du if/else).`, 'control reaches end of non-void function');
    }
    this.rtDiags.push(...this.diags.splice(a0));
    // variables inutilisées (gcc les signale de la dernière à la première)
    for (let i = fn.locals.length - 1; i >= 0; i--) {
      const s = fn.locals[i];
      if (s.refs === 0 && !s.addrTaken) {
        if (s.set) this.warn(s.tok, 'unused-but-set-variable', `La variable « ${s.name} » reçoit des valeurs mais n'est jamais lue : elle ne sert à rien (ou tu as oublié de l'utiliser).`, `variable '${s.name}' set but not used`);
        else this.warn(s.tok, 'unused-variable', `La variable « ${s.name} » est déclarée mais jamais utilisée.`, `unused variable '${s.name}'`);
      }
    }
    for (const s of fn.statics) if (s.refs === 0 && !s.addrTaken && !s.set) this.warn(s.tok, 'unused-variable', `La variable « ${s.name} » est déclarée mais jamais utilisée.`, `unused variable '${s.name}'`);
    for (const s of fn.params) {
      if (s.refs === 0 && !s.addrTaken) {
        if (s.set) this.warn(s.declLoc || s.tok, 'unused-but-set-parameter', `Le paramètre « ${s.name} » est modifié mais jamais lu.`, `parameter '${s.name}' set but not used`);
        else this.warn(s.declLoc || s.tok, 'unused-parameter', `Le paramètre « ${s.name} » n'est jamais utilisé dans la fonction.`, `unused parameter '${s.name}'`);
      }
    }
    const b0 = this.diags.length;
    // variables lues sans avoir reçu de valeur (règles de gcc -O0 : aucune affectation ne peut atteindre la lecture)
    for (const s of fn.locals) {
      if (s.hasInit || s.addrTaken || !isScalar(s.type) || !s.uses) continue;
      const defs = s.defs || [];
      let hit = null, maybe = false;
      for (const u of s.uses) {
        if (typeof u !== 'object' || u.seq == null || u.uneval) continue;
        const before = defs.some((d) => d.seq < u.seq);
        const inLoop = defs.some((d) => d.seq > u.seq && u.loops && u.loops.some((id) => d.loops && d.loops.includes(id)));
        if (!before && !inLoop) { hit = u; maybe = !u.always; break; }
        // en-tête de boucle : la valeur vient de l'entrée (indéterminée) au premier tour
        if (!before && u.header && u.always) { hit = u; maybe = false; break; }
      }
      if (!hit) continue;
      if (maybe) this.warn(hit.scLoc || hit.fullLoc || hit.stmtLoc || hit.loc, 'maybe-uninitialized', `La variable « ${s.name} » peut être lue sans avoir reçu de valeur (dans certains cas, aucune affectation n'a eu lieu avant) : son contenu serait alors indéterminé.`, `'${s.name}' may be used uninitialized`);
      else this.warn(hit.fullLoc || hit.stmtLoc || hit.loc, 'uninitialized', `La variable « ${s.name} » est utilisée sans avoir reçu de valeur : son contenu est indéterminé (ce qui traînait en mémoire).`, `'${s.name}' is used uninitialized`);
      this.note(s.tok, 'Déclarée ici, sans valeur initiale.', `'${s.name}' was declared here`);
    }
    // tableaux et structures locaux : gcc suit chaque case / champ (indices constants) séparément
    const alias = (a, b) => {
      for (let k = 0; k < Math.min(a.length, b.length); k++) {
        const x = a[k], y = b[k];
        if (typeof x === 'object' && x.any) continue;
        if (typeof y === 'object' && y.any) continue;
        if (typeof x === 'number' && typeof y === 'number' && x !== y) return false;
        if (x.f && y.f && x.f !== y.f) return false;
      }
      return true;
    };
    for (const s of fn.locals) {
      if (s.hasInit || s.addrTaken || s.aggEsc || !s.uses || !(s.type.k === 'array' || isAgg(s.type))) continue;
      // un tableau indexé par une variable (t[i]) est « adressable » pour gcc : tout appel de fonction
      // susceptible d'écrire en mémoire (scanf, getchar, fonction perso…) peut alors l'avoir rempli
      const defs = (s.defs || []).concat(s.varIdx ? (fn.calls || []).filter((c) => c.clob) : []);
      let hit = null, maybe = false, path = null;
      for (const u of s.uses) {
        if (typeof u !== 'object' || u.seq == null || u.uneval) continue;
        let p;
        if (u.acc) { if (!isScalar(u.acc.type)) continue; p = u.acc.aggPath; }
        else if (u.wholeRead) p = [];
        else continue;
        const al = (d) => alias(d.path || [], p);
        const before = defs.some((d) => d.seq < u.seq && al(d));
        const inLoop = defs.some((d) => d.seq > u.seq && al(d) && u.loops && u.loops.some((id) => d.loops && d.loops.includes(id)));
        if (!before && !inLoop) { hit = u; maybe = !u.always; path = p; break; }
        if (!before && u.header && u.always) { hit = u; maybe = false; path = p; break; }
      }
      if (!hit) continue;
      const lastF = path.map((c) => !!(c && c.f)).lastIndexOf(true);
      const nm = s.name + path.slice(0, lastF + 1).map((c) => c.f ? '.' + c.f : '[' + (typeof c === 'object' ? c.text : c) + ']').join('');
      const loc = hit.wholeRead || (hit.acc && (hit.acc.callLoc || hit.acc.directLoc || hit.acc.accLoc)) || hit.loc;
      let fr;
      if (nm !== s.name) fr = maybe ? `Le champ « ${nm} » peut être lu avant d'avoir reçu une valeur (aucune affectation ne le remplit forcément avant) : son contenu serait indéterminé.` : `Le champ « ${nm} » est lu alors qu'aucune valeur n'y a été rangée : son contenu est indéterminé (ce qui traînait en mémoire).`;
      else if (s.type.k === 'array') { const c = exprNameAcc(hit); fr = maybe ? `La case « ${c} » du tableau « ${s.name} » peut être lue avant d'avoir reçu une valeur (aucune affectation ne la remplit forcément avant) : son contenu serait indéterminé.` : `La case « ${c} » du tableau « ${s.name} » est lue alors qu'aucune valeur n'y a été rangée : son contenu est indéterminé (ce qui traînait en mémoire).`; }
      else fr = `La structure « ${s.name} » est copiée alors qu'aucun de ses champs n'a reçu de valeur : son contenu est indéterminé.`;
      if (maybe) this.warn(loc, 'maybe-uninitialized', fr, `'${nm}' may be used uninitialized`);
      else this.warn(loc, 'uninitialized', fr, `'${nm}' is used uninitialized`);
      this.note(s.tok, 'Déclaré ici, sans valeur initiale.', `'${s.name}' declared here`);
    }
    this.useAfterFree(f);
    this.unDiags.push(...this.diags.splice(b0));
  }
  // -Wuse-after-free (gcc 12+, niveau 2 avec -Wall) : un pointeur utilisé après free(p) ou realloc(p, …).
  // Comme gcc à -O0 : seulement les utilisations qui suivent la libération dans le même bloc (ou dans
  // les instructions imbriquées qui suivent) ; les comparaisons p == NULL / p != NULL ne comptent pas ;
  // les pointeurs copiés avant la libération (q = p, q = p + 1, q = &p[1]) sont suivis.
  useAfterFree(f) {
    if (this.sys || this.wlevel < WLEVEL['use-after-free'] || this.wdisabled.has('use-after-free')) return;
    const strip = (e) => { while (e && e.op === 'conv') e = e.e; return e; };
    const ptrSym = (e) => { e = strip(e); return e && e.op === 'var' && e.sym && (e.sym.kind === 'local' || e.sym.kind === 'param') && isPtr(e.sym.type) ? e.sym : null; };
    const derived = (e) => {
      e = strip(e);
      if (!e) return null;
      if (e.op === 'var') return ptrSym(e);
      if (e.op === 'padd') return derived(e.p);
      if (e.op === 'addr') { const x = e.e; if (x.op === 'member' && x.arrow) return derived(x.e.e); if (x.op === 'deref') return derived(x.e); }
      return null;
    };
    const alias = new Map(); // pointeur → variable dont il est dérivé
    const entries = [], all = []; // libérations suivies : { syms, call, how, res, depth, uses }
    let suppressed = new Set(), depth = 0;
    const self = this;
    const lineOf = (loc) => loc && loc.line;
    const callSpan = (c) => { const l = Object.assign({}, c.loc); if (c.rp && c.rp.line === l.line) { l.rcol = l.col; l.ecol = c.rp.ecol; } return l; };
    const exprStart = (e) => { e = strip(e); if (!e) return null; if (e.op === 'member' && e.arrow) return exprStart(e.e.e); if (e.op === 'deref' && e.idx) return exprStart(e.idx.base); if (e.op === 'padd') return exprStart(e.p); return e.loc; };
    const exprEnd = (e) => { e = strip(e); if (!e) return null; if (e.op === 'member') return e.nameLoc.ecol; if (e.op === 'call') return e.rp.ecol; if (e.op === 'deref' && e.idx) { const x = exprEnd(e.idx.index); return x == null ? null : x + 1; } return e.loc && e.loc.ecol; };
    const useLoc = (path, stmtRoot) => {
      // path : ancêtres de la variable, du plus haut au plus bas
      for (let k = path.length - 2; k >= 0; k--) {
        const n = path[k];
        if (n.op === 'call' && path[k + 1] !== n.fn) return callSpan(n);
      }
      let acc = null;
      for (let k = path.length - 2; k >= 0; k--) {
        const n = path[k];
        if (n.op === 'conv' || n.op === 'padd') continue;
        if (n.op === 'deref' && n.arrowBase) continue;
        if (n.op === 'member' && n.arrow) { acc = n; break; }
        if (n.op === 'deref') { acc = n; break; }
        break;
      }
      const v = path[path.length - 1];
      if (!acc) return v.loc;
      // « int v = c->val; » : gcc situe la lecture sur le nom de la variable déclarée
      if (stmtRoot && stmtRoot.op === 'decl' && strip(path[0]) === acc && stmtRoot.sym && stmtRoot.sym.tok) return L(stmtRoot.sym.tok);
      const idxNonZero = acc.op === 'deref' && acc.idx && !(strip(acc.idx.index).op === 'num' && Number(strip(acc.idx.index).v) === 0);
      const parent = path[path.indexOf(acc) - 1];
      if (parent && parent.op === 'assign' && parent.seqLoc) {
        // écriture à travers le pointeur libéré : une seule instruction gimple, située sur l'affectation
        if (parent.l === acc) return idxNonZero ? Object.assign({}, acc.bracketLoc) : parent.seqLoc;
        // lecture : dans une variable, une seule instruction ; vers la mémoire, la lecture est à part
        if (strip(parent.r) === acc && (parent.l.op === 'var' || idxNonZero)) return parent.seqLoc;
      }
      if (acc.op === 'member') {
        const l = Object.assign({}, acc.loc), st = exprStart(acc), en = exprEnd(acc);
        if (st && st.line === l.line) { l.rcol = st.col; l.ecol = en; }
        return l;
      }
      if (acc.idx) {
        const l = Object.assign({}, acc.bracketLoc), st = exprStart(acc), en = exprEnd(acc);
        if (st && st.line === l.line && en) { l.rcol = st.col; l.ecol = en; }
        return l;
      }
      return acc.loc;
    };
    const report = (ent, sym, path, stmtRoot, maybe) => {
      const loc = useLoc(path, stmtRoot);
      const ln = lineOf(ent.call.loc);
      if (ent.how === 'free') self.warn(loc, 'use-after-free', `Le pointeur « ${sym.name} » ${maybe ? 'peut être utilisé' : 'est utilisé'} après le free() de la ligne ${ln} : ce bloc a été rendu, on ne doit plus ni le lire, ni l'écrire, ni le libérer à nouveau. Récupère d'abord ce dont tu as besoin (par exemple le maillon suivant), puis libère.`, `pointer '${sym.name}' ${maybe ? 'may be' : ''}${maybe ? ' ' : ''}used after 'free'`);
      else self.warn(loc, 'use-after-free', `Le pointeur « ${sym.name} » vise peut-être l'ancien bloc, libéré par le realloc() de la ligne ${ln} (realloc peut déplacer le bloc) : après un realloc réussi, n'utilise que la nouvelle adresse et recalcule les pointeurs vers l'intérieur du bloc.`, `pointer '${sym.name}' may be used after 'realloc'`);
      self.note(callSpan(ent.call), ent.how === 'free' ? 'Le free() a lieu ici.' : 'Le realloc() a lieu ici.', `call to '${ent.how}' here`);
    };
    // gcc signale chaque instruction qui utilise le pointeur (une fois par instruction)
    const used = (sym, path, stmtRoot) => {
      for (const ent of entries) {
        if (suppressed.has(ent) || !ent.syms.has(sym)) continue;
        if (!ent.uses.some((u) => u.stmtRoot === stmtRoot)) ent.uses.push({ sym, path, stmtRoot, maybe: depth > ent.depth });
        return;
      }
    };
    const kill = (sym) => { for (const ent of entries) ent.syms.delete(sym); alias.delete(sym); };
    const define = (sym, rhs) => {
      kill(sym);
      const d = derived(rhs);
      if (d && d !== sym) {
        alias.set(sym, d);
        for (const ent of entries) if (ent.syms.has(d)) ent.syms.add(sym);
      }
      const c = strip(rhs);
      if (c && c.op === 'call' && c.relEntry) c.relEntry.res = sym;
    };
    const freed = (call, how) => {
      const s = ptrSym(call.args[0]);
      if (!s) return;
      // gcc suit le pointeur libéré et ceux qui en ont été dérivés (pas l'inverse)
      const syms = new Set([s]);
      for (const a of alias.keys()) { let x = a, k = 0; while (x && k++ < 50) { x = alias.get(x); if (x === s) { syms.add(a); break; } } }
      const ent = { syms, call, how, res: null, depth, uses: [] };
      entries.push(ent); all.push(ent);
      if (how === 'realloc') call.relEntry = ent;
    };
    const cond = (e, path, root) => { const v = strip(e); if (v && v.op === 'var') return; visit(e, path, root); };
    function visit(e, path, root) {
      if (!e || typeof e !== 'object') return;
      const p = path.concat([e]);
      switch (e.op) {
        case 'var': { if (e.sym && e.sym.kind !== 'func') used(e.sym, p, root); return; }
        case 'assign': {
          visit(e.r, p, root);
          if (e.l.op === 'var') { if (ptrSym(e.l)) define(e.l.sym, e.r); return; }
          visit(e.l, p, root);
          return;
        }
        case 'call': {
          visit(e.fn, p, root);
          for (const a of e.args || []) visit(a, p, root);
          if (e.name === 'free' && e.args && e.args.length === 1) freed(e, 'free');
          else if (e.name === 'realloc' && e.args && e.args.length === 2) freed(e, 'realloc');
          return;
        }
        case 'pcmp': {
          if (e.bop === '==' || e.bop === '!=') { if (!ptrSym(e.l)) visit(e.l, p, root); if (!ptrSym(e.r)) visit(e.r, p, root); return; }
          break;
        }
        case 'not': cond(e.e, p, root); return;
        case 'land': case 'lor': cond(e.l, p, root); cond(e.r, p, root); return;
        case 'cond': cond(e.c, p, root); visit(e.a, p, root); visit(e.b, p, root); return;
        case 'addr': { const x = e.e; if (x && x.op === 'var') return; break; }
        case 'cmplit': case 'num': case 'str': case 'vlasize': return;
      }
      for (const k of ['e', 'l', 'r', 'p', 'i', 'c', 'a', 'b']) if (e[k] && typeof e[k] === 'object' && e[k].op) visit(e[k], p, root);
      if (Array.isArray(e.args)) for (const a of e.args) visit(a, p, root);
    }
    // condition « tmp == NULL » / « !tmp » (échec du realloc) : l'ancien bloc est toujours valide dans cette branche
    const failTest = (c) => {
      c = strip(c);
      if (!c) return null;
      let s = null, neg = false;
      if (c.op === 'not') s = ptrSym(c.e);
      else if (c.op === 'var') { s = ptrSym(c); neg = true; }
      else if (c.op === 'pcmp' && (c.bop === '==' || c.bop === '!=')) {
        const z = (x) => { x = strip(x); return x && x.op === 'num' && Number(x.v) === 0; };
        if (z(c.r)) s = ptrSym(c.l); else if (z(c.l)) s = ptrSym(c.r);
        neg = c.bop === '!=';
      }
      if (!s) return null;
      const ents = entries.filter((x) => x.how === 'realloc' && x.res === s);
      return ents.length ? { ents, neg } : null;
    };
    const nested = (fn) => { const mark = entries.length; depth++; try { fn(); } finally { depth--; } entries.length = mark; };
    const withSupp = (ents, fn) => { const old = suppressed; suppressed = new Set([...old, ...ents]); try { fn(); } finally { suppressed = old; } };
    function stmt(s) {
      if (!s) return;
      switch (s.op) {
        case 'block': for (const it of s.items) stmt(it); return;
        case 'expr': visit(s.e, [], s); return;
        case 'decl': {
          if (!s.init) return;
          for (const it of s.init) if (it && it.expr) visit(it.expr, [], s);
          if (s.init.length === 1 && s.init[0].expr && isPtr(s.sym.type)) define(s.sym, s.init[0].expr);
          return;
        }
        case 'return': if (s.e) visit(s.e, [], s); return;
        case 'if': {
          cond(s.c, [], s);
          const ft = failTest(s.c);
          nested(() => { if (ft && !ft.neg) withSupp(ft.ents, () => stmt(s.then)); else stmt(s.then); });
          if (s.els) nested(() => { if (ft && ft.neg) withSupp(ft.ents, () => stmt(s.els)); else stmt(s.els); });
          return;
        }
        case 'while': cond(s.c, [], s); nested(() => stmt(s.body)); return;
        case 'do': nested(() => stmt(s.body)); cond(s.c, [], s); return;
        case 'for': stmt(s.init); if (s.c) cond(s.c, [], s); nested(() => { stmt(s.body); if (s.step) visit(s.step, [], s); }); return;
        case 'switch': visit(s.c, [], s); nested(() => stmt(s.body)); return;
        case 'label': case 'case': case 'default': stmt(s.body); return;
      }
    }
    stmt(f.body);
    // ordre de gcc : libération par libération, utilisations de la dernière à la première
    for (const ent of all) for (let k = ent.uses.length - 1; k >= 0; k--) { const u = ent.uses[k]; report(ent, u.sym, u.path, u.stmtRoot, u.maybe); }
  }
  alwaysReturns(s) {
    if (!s) return false;
    switch (s.op) {
      case 'return': return true;
      case 'block': {
        for (const it of s.items) if (this.alwaysReturns(it)) return true;
        return false;
      }
      case 'if': return !!s.els && this.alwaysReturns(s.then) && this.alwaysReturns(s.els);
      case 'expr': return s.e.op === 'call' && s.e.fn.op === 'var' && (s.e.fn.sym.noreturn || ['exit', 'abort', '_Exit', '__builtin_assert_fail'].includes(s.e.fn.sym.name));
      case 'while': case 'for': {
        const inf = !s.c || (s.c.op === 'num' && Number(s.c.v) !== 0);
        return inf && !this.hasBreak(s.body, 0);
      }
      case 'do': return this.alwaysReturns(s.body) || ((s.c.op === 'num' && Number(s.c.v) !== 0) && !this.hasBreak(s.body, 0));
      case 'switch': {
        if (!s.dflt) return false;
        if (this.hasBreak(s.body, 0, true)) return false;
        const b = s.body;
        if (b.op !== 'block') return this.alwaysReturns(b);
        const last = b.items[b.items.length - 1];
        return this.alwaysReturns(last) || this.alwaysReturnsCase(last);
      }
      case 'label': case 'case': case 'default': return this.alwaysReturns(s.body);
      case 'goto': return true;
    }
    return false;
  }
  alwaysReturnsCase(s) { return s && (s.op === 'case' || s.op === 'default') && this.alwaysReturns(s.body); }
  hasBreak(s, depth, inSwitch) {
    if (!s) return false;
    switch (s.op) {
      case 'break': return depth === 0;
      case 'block': return s.items.some((x) => this.hasBreak(x, depth, inSwitch));
      case 'if': return this.hasBreak(s.then, depth, inSwitch) || this.hasBreak(s.els, depth, inSwitch);
      case 'while': case 'for': case 'do': return inSwitch ? false : false;
      case 'switch': return inSwitch ? false : this.hasBreak(s.body, depth, true) && false;
      case 'label': case 'case': case 'default': return this.hasBreak(s.body, depth, inSwitch);
    }
    return false;
  }

  /* ---------- unité de traduction ---------- */
  injectHeaders(headers) {
    const T = this.T, M = this.M;
    const td = (name, t) => { if (!this.scopes[0].vars.has(name)) this.scopes[0].vars.set(name, { kind: 'typedef', type: CC.derive(t, { td: name }), sys: true }); };
    const need = new Set();
    for (const h of headers) for (const t of ((CC.STD_HEADERS[h] || {}).types || [])) need.add(t);
    const L64 = M.long === 8;
    const base = { size_t: T.size_t, ssize_t: T.ssize_t, ptrdiff_t: T.ptrdiff_t, time_t: T.long, clock_t: T.long,
      int8_t: T.schar, uint8_t: T.uchar, int16_t: T.short, uint16_t: T.ushort, int32_t: T.int, uint32_t: T.uint,
      int64_t: L64 ? T.long : T.llong, uint64_t: L64 ? T.ulong : T.ullong, intptr_t: T.long, uintptr_t: T.ulong,
      intmax_t: L64 ? T.long : T.llong, uintmax_t: L64 ? T.ulong : T.ullong };
    for (const [n, t] of Object.entries(CC.HEADER_INTS || {})) base[n] = T[t];
    for (const n of need) {
      if (n === 'FILE') { this.scopes[0].tags.set('_IO_FILE', T.FILE); this.scopes[0].vars.set('FILE', { kind: 'typedef', type: T.FILE, sys: true }); }
      else if (base[n]) td(n, base[n]);
    }
    const parts = this.parts || (this.parts = new Set());
    const decls = [];
    for (const h of headers) for (const x of (CC.HEADER_TYPES || {})[h] || []) if (!parts.has(x)) { parts.add(x); decls.push([h, CC.TYPE_PARTS[x]]); }
    for (const h of headers) if ((CC.HEADER_DECLS || {})[h]) decls.push([h, CC.HEADER_DECLS[h]]);
    for (const [h, src] of decls) {
      const toks = CC.lex(src, '/usr/include/' + h);
      const saveT = this.toks, saveP = this.p, savePrev = this.prev;
      this.toks = toks; this.p = 0; this.sys = true; this.sysHeader = h;
      while (this.tok.k !== 'eof') this.declaration(true);
      this.toks = saveT; this.p = saveP; this.prev = savePrev; this.sys = false; this.sysHeader = null;
    }
  }
  parseTU() {
    this.injectHeaders(this.o.headers || []);
    while (this.tok.k !== 'eof') {
      if (this.accept(';')) { continue; }
      this.declaration(true);
    }
    this.diags.push(...(this.rtDiags || []));
    // fonctions static jamais utilisées
    for (const s of this.tu.syms) {
      if (s.kind === 'func' && s.static && s.defined && s.refs === 0 && !s.lib) this.warn(s.tok, 'unused-function', `La fonction static « ${s.name} » n'est jamais utilisée.`, `'${s.name}' defined but not used`);
      if (s.kind === 'func' && s.static && !s.defined && s.refs > 0 && !s.lib) this.warn(s.tok, 'pedantic', `La fonction static « ${s.name} » est utilisée mais jamais définie.`, `'${s.name}' used but never defined`);
    }
    this.diags.push(...(this.unDiags || []));
    return this.tu;
  }
}
CC.Parser = Parser;
CC.L = L;

})(typeof globalThis !== 'undefined' ? globalThis : this);
