/* Révisions Prog Système : moteur « C simulé ».
   cc.js : le « gcc » du simulateur. Compile un ou plusieurs fichiers .c, fait l'édition de liens
   (références indéfinies, -lm, définitions multiples), place les variables globales et les chaînes,
   puis exécute le programme et renvoie tout ce qu'un terminal aurait affiché. */
(function (G) {
'use strict';
const CC = G.CC;
const { isInt, isFlt, isPtr, isAgg } = CC.ty;
const P = CC.P, NULLP = CC.NULLP, Trap = CC.Trap;
const { LIVE } = CC.OBJ;

/* ---------- parcours générique de l'arbre ---------- */
const EKEYS = ['l', 'r', 'e', 'c', 'a', 'b', 'p', 'i', 'fn'];
function walkExpr(e, cb) {
  if (!e || typeof e !== 'object') return;
  cb(e);
  for (const k of EKEYS) if (e[k] && typeof e[k] === 'object' && e[k].op) walkExpr(e[k], cb);
  if (e.args) for (const a of e.args) walkExpr(a, cb);
  if (e.op === 'cmplit' && e.init) for (const it of e.init) if (it.expr) walkExpr(it.expr, cb);
  if (e.op === 'vlasize' && e.t) walkType(e.t, cb);
}
function walkType(t, cb) {
  for (let ty = t; ty;) {
    if (ty.k === 'array') { if (ty.vla && ty.vla.e) walkExpr(ty.vla.e, cb); ty = ty.of; } else if (ty.k === 'ptr') ty = ty.to; else break;
  }
}
function walkStmt(s, cb, we) {
  if (!s) return;
  const W = we || walkExpr;
  switch (s.op) {
    case 'block': for (const it of s.items) walkStmt(it, cb, we); return;
    case 'decl': if (s.init) for (const it of s.init) if (it.expr) W(it.expr, cb); if (s.sym && s.sym.type.vm) walkType(s.sym.type, cb); return;
    case 'expr': W(s.e, cb); return;
    case 'if': W(s.c, cb); walkStmt(s.then, cb, we); walkStmt(s.els, cb, we); return;
    // avec we (ordre du code machine de gcc -O0), la condition d'une boucle est placée après le corps
    case 'while': if (we) { walkStmt(s.body, cb, we); W(s.c, cb); } else { W(s.c, cb); walkStmt(s.body, cb, we); } return;
    case 'do': if (we) { walkStmt(s.body, cb, we); W(s.c, cb); } else { W(s.c, cb); walkStmt(s.body, cb, we); } return;
    case 'for': walkStmt(s.init, cb, we); if (we) { walkStmt(s.body, cb, we); W(s.step, cb); W(s.c, cb); } else { W(s.c, cb); W(s.step, cb); walkStmt(s.body, cb, we); } return;
    case 'switch': W(s.e, cb); walkStmt(s.body, cb, we); return;
    case 'case': case 'default': case 'label': walkStmt(s.body, cb, we); return;
    case 'return': W(s.e, cb); return;
  }
}
// parcours dans l'ordre du code machine produit par gcc -O0 : les arguments d'un appel
// sont calculés de droite à gauche, puis vient l'appel lui-même
function walkExprCode(e, cb) {
  if (!e || typeof e !== 'object') return;
  if (e.op === 'call') {
    if (e.args) for (let i = e.args.length - 1; i >= 0; i--) walkExprCode(e.args[i], cb);
    if (e.fn && e.fn.op === 'addr' && e.fn.e && e.fn.e.op === 'var') { cb(e); return; }
    walkExprCode(e.fn, cb);
    cb(e);
    return;
  }
  cb(e);
  for (const k of EKEYS) if (e[k] && typeof e[k] === 'object' && e[k].op) walkExprCode(e[k], cb);
  if (e.op === 'cmplit' && e.init) for (const it of e.init) if (it.expr) walkExprCode(it.expr, cb);
  if (e.op === 'vlasize' && e.t) walkType(e.t, cb);
}
CC.walkExpr = walkExpr; CC.walkStmt = walkStmt;

/* ---------- messages façon gcc ---------- */
const Q = (s) => String(s).replace(/'([^'\n]*)'/g, '‘$1’');
CC.gccQuotes = Q;
// Texte affiché par gcc pour une liste de diagnostics (sources : {fichier: texte})
// colonne « affichée » façon gcc 13 : une tabulation va au prochain multiple de 8
function dispCol(line, col) {
  let c = 0;
  for (let i = 0; i < col - 1 && i < line.length; i++) c = line[i] === '\t' ? (Math.floor(c / 8) + 1) * 8 : c + 1;
  return c + Math.max(0, col - 1 - line.length) + 1;
}
function expandTabs(line) {
  let o = '';
  for (const ch of line) o += ch === '\t' ? ' '.repeat(8 - (o.length % 8)) : ch;
  return o;
}
CC.formatDiags = function (diags, sources) {
  const out = [];
  let lastFn = null, lastFile = null, lastLoc = null;
  const lineOf = (file, n) => { const s = sources && sources[file]; return s == null ? null : s.split('\n')[n - 1]; };
  // ligne de soulignement : « ^ » pour le point principal, « ~ » pour les plages
  const mark = (arr, from, to, ch) => {
    for (let i = from; i < to; i++) { while (arr.length <= i) arr.push(' '); if (arr[i] === ' ' || ch === '^') arr[i] = ch; }
  };
  let lastInc = '';
  for (const d of diags) {
    if (d.sev === 'hint') continue;
    const file = d.file || 'main.c';
    // erreur dans un .h : gcc rappelle d'où il a été inclus
    const incKey = d.inc ? d.inc.map((x) => x.file + ':' + x.line).join(',') : '';
    if (incKey !== lastInc) {
      if (d.inc) out.push(d.inc.map((x, i) => (i === 0 ? 'In file included from ' : '                 from ') + x.file + ':' + x.line).join(',\n') + ':');
      lastInc = incKey;
    }
    if (d.func && (d.func !== lastFn || file !== lastFile) && d.sev !== 'note') { out.push(`${file}: In function ${Q("'" + d.func + "'")}:`); lastFn = d.func; lastFile = file; }
    if (!d.func && d.sev !== 'note' && lastFn !== null) { out.push(`${file}: At top level:`); lastFn = null; }
    const line = d.line > 0 ? lineOf(file, d.line) : null;
    const col = line != null ? dispCol(line, Math.max(1, d.col)) : d.col;
    out.push(`${file}:${d.line}${d.noCol ? '' : ':' + col}: ${d.fatal ? 'fatal error' : d.sev}: ${Q(d.gcc)}`);
    if (d.noCol) { lastLoc = null; continue; }
    const key = file + ':' + d.line + ':' + d.col + ':' + (d.ecol || 0) + ':' + (d.rcol || 0) + ':' + incKey;
    const fix = typeof d.fixit === 'string' ? d.fixit : null;
    // gcc n'affiche pas deux fois de suite le même endroit (sauf s'il propose une correction)
    if (key === lastLoc && !fix && !d.fixInsert) continue;
    lastLoc = key;
    if (line == null) continue;
    if (d.fixInsert) {
      const pl = d.fixAfter ? lineOf(file, d.fixAfter) : null;
      if (pl != null) out.push(`${String(d.fixAfter).padStart(5)} | ${expandTabs(pl)}`);
      out.push(`  +++ |+${d.fixInsert}`);
      out.push(`${String(d.line).padStart(5)} | ${expandTabs(line)}`);
      continue;
    }
    const c0 = col - 1;
    let c1 = d.ecol && d.ecol > d.col ? dispCol(line, d.ecol) - 1 : c0 + 1;
    if (c1 > expandTabs(line).length + 1) c1 = Math.max(c0 + 1, expandTabs(line).length);
    const r0 = d.rcol && d.rcol < d.col ? dispCol(line, d.rcol) - 1 : c0;
    const extraRanges = (d.ranges || (d.range2 ? [d.range2] : [])).filter((r) => r && r.file === file);
    const blocks = [];  // { n: n° de ligne, text, u: soulignement, rows: étiquettes, fix }
    const main = [];
    mark(main, r0, c1, '~'); mark(main, c0, c0 + 1, '^');
    const fc = d.fixcol ? dispCol(line, d.fixcol) - 1 : c0;
    const mb = { n: d.line, text: line, u: main, rows: [], fix: fix ? ' '.repeat(fc) + fix : null };
    blocks.push(mb);
    for (const r of extraRanges) {
      const l2 = lineOf(file, r.line);
      if (l2 == null) continue;
      const a = dispCol(l2, r.col) - 1, b = r.ecol && r.ecol > r.col ? dispCol(l2, r.ecol) - 1 : a + 1;
      let blk = blocks.find((x) => x.n === r.line);
      if (!blk) { blk = { n: r.line, text: l2, u: [], rows: [], fix: null }; blocks.push(blk); }
      mark(blk.u, a, b, '~');
    }
    // étiquettes sous les plages (types attendus / reçus), même disposition que gcc
    const labs = (d.labels || []).filter((l) => l.line === d.line).map((l) => ({ c: dispCol(line, l.col) - 1, text: l.text, vbar: true })).sort((x, y) => x.c - y.c);
    if (labs.length) {
      let maxRow = 1, next = Infinity;
      for (let i = labs.length - 1; i >= 0; i--) {
        const lb = labs[i];
        if (lb.c + lb.text.length >= next) { maxRow++; if (lb.c === next) lb.vbar = false; }
        lb.row = maxRow; next = lb.c;
      }
      const put = (arr, c, txt) => { while (arr.length < c) arr.push(' '); for (let k = 0; k < txt.length; k++) arr[c + k] = txt[k]; };
      const vb = [];
      for (const lb of labs) if (lb.vbar) put(vb, lb.c, '|');
      mb.rows.push(vb.join(''));
      for (let r = 1; r <= maxRow; r++) {
        const row = [];
        for (const lb of labs) {
          if (lb.row === r) put(row, lb.c, lb.text);
          else if (lb.row > r && lb.vbar) put(row, lb.c, '|');
        }
        mb.rows.push(row.join(''));
      }
    }
    blocks.sort((x, y) => x.n - y.n);
    for (const bk of blocks) {
      out.push(`${String(bk.n).padStart(5)} | ${expandTabs(bk.text)}`);
      out.push(`      | ${bk.u.join('').replace(/\s+$/, '')}`);
      for (const r of bk.rows) out.push(`      | ${r.replace(/\s+$/, '')}`);
      if (bk.fix) out.push(`      | ${bk.fix}`);
    }
  }
  // une erreur fatale (en-tête introuvable…) arrête gcc tout de suite
  if (diags.some((d) => d.werror)) out.push('cc1: all warnings being treated as errors');
  if (diags.some((d) => d.fatal)) out.push('compilation terminated.');
  return out.join('\n');
};

/* ---------- compilation d'un fichier ---------- */
function compileTU(name, src, o, T, allFiles, pre) {
  const diags = [];
  const pp = new CC.PP({ diags, model: o.M, files: allFiles, defines: o.defines });
  // diagnostics dans un .h dont l'emplacement n'a pas gardé la chaîne d'inclusion : on la retrouve par le nom du fichier
  const fixInc = (list) => { for (const d of list) if (!d.inc && d.file && d.file !== name && pp.chainOf && pp.chainOf[d.file]) d.inc = pp.chainOf[d.file]; };
  try {
    const toks = pp.run(name, src, pre);
    const p = new CC.Parser(toks, { diags, headers: [...pp.headers], macros: [...pp.macros.values()].filter((m) => !m.builtin).map((m) => m.name), file: name, model: o.M, T, Wall: o.Wall, Wextra: o.Wextra, Werror: o.Werror, Wvla: o.Wvla, wno: o.wno, inclLines: pp.inclLines || [] });
    const tu = p.parseTU();
    tu.parser = p;
    fixInc(diags);
    return { tu, diags };
  } catch (e) {
    // garder les avertissements émis avant l'erreur (gcc les affiche aussi)
    if (e instanceof CC.CompileError && !e.partial) e.partial = diags.filter((d) => d !== e.diag);
    if (e instanceof CC.CompileError) fixInc([e.diag].concat(e.partial || [], e.diag.notes || []));
    throw e;
  }
}

/* ---------- valeurs constantes des initialiseurs globaux ---------- */
// Renvoie {k:'int', v:BigInt} | {k:'flt', v:number} | {k:'addr', target, off} ; null si non constant
function evalStatic(e, ctx) {
  if (!e) return null;
  switch (e.op) {
    case 'num':
      if (isFlt(e.type)) return { k: 'flt', v: Number(e.v) };
      return { k: 'int', v: CC.big(e.v) };
    case 'str': return { k: 'addr', target: { kind: 'str', tu: ctx.tu, sid: e.sid }, off: 0 };
    case 'decay': return lvalStatic(e.e, ctx);
    case 'addr':
      if (e.fdecay) {
        const x = e.e;
        if (x.op === 'var' && x.sym.kind === 'func') return { k: 'addr', target: { kind: 'func', sym: x.sym }, off: 0 };
        if (x.op === 'deref') return evalStatic(x.e, ctx);
        return null;
      }
      return lvalStatic(e.e, ctx);
    case 'var':
      if (e.sym.kind === 'func') return { k: 'addr', target: { kind: 'func', sym: e.sym }, off: 0 };
      // extension de gcc : une variable const initialisée par une constante
      if (e.sym.type.cnst && e.sym.init && e.sym.init.length === 1 && e.sym.init[0].expr && !isAgg(e.sym.type) && e.sym.type.k !== 'array') return evalStatic(e.sym.init[0].expr, ctx);
      return null;
    case 'padd': {
      const p = evalStatic(e.p, ctx), i = evalStatic(e.i, ctx);
      if (!p || !i || p.k !== 'addr' || i.k !== 'int') return null;
      const es = e.type.to.k === 'void' || e.type.to.k === 'func' ? 1 : e.type.to.size;
      return { k: 'addr', target: p.target, off: p.off + Number(i.v) * es * (e.neg ? -1 : 1) };
    }
    case 'conv': {
      if (e.toVoid) return null;
      const v = evalStatic(e.e, ctx);
      if (!v) return null;
      const t = e.type;
      if (isPtr(t)) return v.k === 'flt' ? null : v;
      if (isInt(t)) {
        if (v.k === 'addr') return t.size === ctx.ps ? v : null;
        if (v.k === 'flt') return { k: 'int', v: CC.big(CC.Parser.prototype.toIntConst ? CC.Parser.prototype.toIntConst(v.v, e.e.type, t) : CC.normInt(BigInt(Math.trunc(v.v)), t)) };
        return { k: 'int', v: CC.big(CC.normInt(v.v, t)) };
      }
      if (isFlt(t)) {
        if (v.k === 'addr') return null;
        const x = Number(v.v);
        return { k: 'flt', v: t.name === 'float' ? Math.fround(x) : x };
      }
      return v;
    }
    case 'cond': {
      const c = evalStatic(e.c, ctx);
      if (!c) return null;
      const truthy = c.k === 'addr' ? true : c.k === 'flt' ? c.v !== 0 : c.v !== 0n;
      return evalStatic(truthy ? e.a : e.b, ctx);
    }
    case 'neg': case 'pos': case 'bnot': case 'not': case 'bin': case 'land': case 'lor': {
      if (isFlt(e.type) || (e.op === 'bin' && isFlt(e.l.type))) {
        const f = ctx.parser.evalConstF(e);
        if (f !== null) return { k: 'flt', v: f };
        if (e.op === 'bin' && ['<', '>', '<=', '>=', '==', '!='].includes(e.bop)) {
          const a = evalStatic(e.l, ctx), b = evalStatic(e.r, ctx);
          if (!a || !b || a.k === 'addr' || b.k === 'addr') return null;
          const x = Number(a.v), y = Number(b.v);
          const r = { '<': x < y, '>': x > y, '<=': x <= y, '>=': x >= y, '==': x === y, '!=': x !== y }[e.bop];
          return { k: 'int', v: r ? 1n : 0n };
        }
        return null;
      }
      const v = ctx.parser.tryConst(e);
      return v === null ? null : { k: 'int', v };
    }
  }
  return null;
}
function lvalStatic(e, ctx) {
  switch (e.op) {
    case 'var':
      if (e.sym.kind === 'global') return { k: 'addr', target: { kind: 'var', sym: e.sym }, off: 0 };
      if (e.sym.kind === 'func') return { k: 'addr', target: { kind: 'func', sym: e.sym }, off: 0 };
      return null;
    case 'str': return { k: 'addr', target: { kind: 'str', tu: ctx.tu, sid: e.sid }, off: 0 };
    case 'deref': { const v = evalStatic(e.e, ctx); return v && v.k === 'addr' ? v : null; }
    case 'member': {
      const b = e.arrow ? evalStatic(e.e, ctx) : lvalStatic(e.e, ctx);
      return b && b.k === 'addr' ? { k: 'addr', target: b.target, off: b.off + e.field.offset } : null;
    }
  }
  return null;
}

/* ---------- compilation + édition de liens ---------- */
// files : [{name, src, headers?, quiet?, objName?}] ; opts : {Wall, Wextra, Werror, lm, model:'LP64'|'ILP32', out, defines}
// headers : en-têtes « figés » au moment où le .o a été produit ; quiet : fichier déjà compilé (un .o),
// ses avertissements ne sont pas réaffichés ; objName : nom du .o dans les messages de l'éditeur de liens
CC.build = function (files, opts) {
  opts = Object.assign({ Wall: true, Wextra: false, lm: true }, opts || {});
  const M = typeof opts.model === 'object' ? opts.model : (opts.model === 'ILP32' ? CC.MODELS.ILP32 : CC.MODELS.LP64);
  const T = CC.makeTypes(M);
  const o = Object.assign({}, opts, { M });
  const diags = [];
  const sources = {};
  const tus = [];
  const allFiles = {};
  for (const f of files) allFiles[f.name] = f.src;
  for (const f of files) {
    sources[f.name] = f.src;
    if (!/\.c$/.test(f.name)) continue;
    try {
      const r = compileTU(f.name, f.src, o, T, f.headers ? Object.assign({}, allFiles, f.headers) : allFiles, f.pre);
      if (!f.quiet) for (const d of r.diags) diags.push(d);
      if (f.objName) r.tu.objName = f.objName;
      if (f.lm !== undefined) r.tu.lm = f.lm; // -lm placé après ce fichier sur la ligne de commande ?
      tus.push(r.tu);
      checkStaticInits(r.tu, M);
    } catch (e) {
      if (e instanceof CC.CompileError) {
        // les avertissements déjà émis + l'erreur
        if (e.partial) for (const d of e.partial) diags.push(d);
        diags.push(e.diag);
        if (e.diag.notes) for (const n of e.diag.notes) diags.push(n);
        return { ok: false, stage: 'compile', diags, sources, text: CC.formatDiags(diags, sources) };
      }
      throw e;
    }
  }
  const errs = diags.filter((d) => d.sev === 'error');
  if (errs.length) return { ok: false, stage: 'compile', diags, sources, text: CC.formatDiags(diags, sources) };
  const link = linkProgram(tus, o, T);
  if (link.errors.length) {
    const lines = [];
    for (const e of link.errors) lines.push(...e.lines);
    lines.push('collect2: error: ld returned 1 exit status');
    return { ok: false, stage: 'link', diags, sources, linkErrors: link.errors, text: (diags.length ? CC.formatDiags(diags, sources) + '\n' : '') + lines.join('\n') };
  }
  const prog = link.prog;
  prog.diags = diags; prog.sources = sources; prog.opts = opts;
  return { ok: true, stage: 'done', diags, sources, prog, text: CC.formatDiags(diags, sources) };
};

/* gcc -c : compilation d'un seul fichier, sans édition de liens */
CC.compileOnly = function (files, name, opts) {
  opts = Object.assign({ Wall: true, Wextra: false }, opts || {});
  const M = typeof opts.model === 'object' ? opts.model : (opts.model === 'ILP32' ? CC.MODELS.ILP32 : CC.MODELS.LP64);
  const T = CC.makeTypes(M);
  const o = Object.assign({}, opts, { M });
  const allFiles = {}, sources = {};
  for (const f of files) { allFiles[f.name] = f.src; sources[f.name] = f.src; }
  const diags = [];
  try {
    const r = compileTU(name, allFiles[name], o, T, allFiles);
    diags.push(...r.diags);
    checkStaticInits(r.tu, M);
  } catch (e) {
    if (!(e instanceof CC.CompileError)) throw e;
    if (e.partial) diags.push(...e.partial);
    diags.push(e.diag);
    if (e.diag.notes) diags.push(...e.diag.notes);
  }
  const ok = !diags.some((d) => d.sev === 'error');
  return { ok, diags, sources, text: CC.formatDiags(diags, sources) };
};

/* gcc -E : le texte produit par le préprocesseur (commentaires retirés, macros remplacées,
   #include recopiés). Le contenu des en-têtes système n'est pas recopié (il fait des centaines de lignes). */
CC.preprocess = function (files, name, opts) {
  opts = opts || {};
  const M = opts.model === 'ILP32' ? CC.MODELS.ILP32 : CC.MODELS.LP64;
  const allFiles = {}, sources = {};
  for (const f of files) { allFiles[f.name] = f.src; sources[f.name] = f.src; }
  const diags = [];
  let toks;
  try {
    toks = new CC.PP({ diags, model: M, files: allFiles, defines: opts.defines, markers: true }).run(name, allFiles[name]);
  } catch (e) {
    if (!(e instanceof CC.CompileError)) throw e;
    diags.push(e.diag);
    return { ok: false, diags, sources, lines: [], text: CC.formatDiags(diags, sources) };
  }
  const lines = [];
  const put = (s, dim) => lines.push({ s, dim: !!dim });
  put(`# 0 "${name}"`); put('# 0 "<built-in>"'); put('# 0 "<command-line>"');
  put('# 1 "/usr/include/stdc-predef.h" 1 3 4'); put('# 0 "<command-line>" 2'); put(`# 1 "${name}"`);
  let file = name, line = 1, cur = null;
  const flush = () => { if (cur !== null) { put(cur); line++; cur = null; } };
  const goTo = (f, l, flag) => { flush(); put(`# ${l} "${f}"${flag ? ' ' + flag : ''}`); file = f; line = l; };
  for (const t of toks) {
    if (t.k === 'eof') break;
    if (t.k === 'mark') {
      if (t.kind === 'enter') goTo(t.file, 1, '1');
      else if (t.kind === 'leave') goTo(t.file, t.line, '2');
      else {
        flush();
        put(`# 1 "/usr/include/${t.name}" 1 3 4`);
        put(`[… contenu de /usr/include/${t.name} : des centaines de lignes de déclarations (prototypes, types, macros), non recopiées ici …]`, true);
        goTo(t.file, t.line, '2');
      }
      continue;
    }
    if (t.file !== file) continue;
    if (cur === null || t.line > line) {
      flush();
      if (t.line - line > 8) { put(`# ${t.line} "${file}"`); line = t.line; }
      while (line < t.line) { put(''); line++; }
      cur = ' '.repeat(Math.max(0, t.col - 1)) + t.s;
    } else cur += (t.ws ? ' ' : '') + t.s;
  }
  flush();
  return { ok: true, diags, sources, lines, text: lines.map((x) => x.s).join('\n') };
};

function checkStaticInits(tu, M) {
  const ctx = { tu: tu.file, ps: M.ptr, parser: tu.parser };
  for (const s of tu.globals) {
    if (!s.init) continue;
    s.relocs = [];
    for (const it of s.init) {
      if (it.bytes) continue;
      const v = evalStatic(it.expr, ctx);
      if (!v || (isAgg(it.type) && v.k !== 'snap')) {
        const loc = (it.expr && it.expr.loc) || s.tok;
        const fr = s.staticLocal
          ? `La variable static « ${s.name} » est initialisée une seule fois, avant le début du programme : sa valeur initiale doit être une constante (pas une variable ni un appel de fonction).`
          : `Une variable globale doit être initialisée avec une constante (nombre, chaîne, adresse d'une globale) : pas avec une autre variable ni un appel de fonction. Fais l'affectation au début de main.`;
        throw new CC.CompileError(CC.Diag('error', loc, fr, 'initializer element is not constant'));
      }
      it.cval = v;
    }
  }
}

function fnSize(f) {
  let n = 0;
  walkStmt(f.body, () => { n++; });
  const cb = (s) => { n += 2; if (s && s.items) for (const x of s.items) cb(x); };
  cb(f.body);
  return 16 + n * 7;
}

function linkProgram(tus, o, T) {
  const M = o.M, ps = M.ptr;
  const errors = [];
  const gFuncs = new Map(), gVars = new Map();
  const funcs = [];
  const objOf = new Map(tus.map((tu) => [tu.file, tu.objName || `/tmp/${tmpName(tu.file)}.o`]));
  const multi = (name, a, b) => errors.push({ kind: 'multiple', name, lines: [
    `/usr/bin/ld: ${objOf.get(b.tu)}: in function \`${b.fn || name}':`,
    `${b.tu}:(.text+0x0): multiple definition of \`${name}'; ${objOf.get(a.tu)}:${a.tu}:(.text+0x0): first defined here`] });
  // définitions
  for (const tu of tus) {
    for (const f of tu.funcs) {
      const rec = { f, tu: tu.file, name: f.name, static: !!f.sym.static, sym: f.sym, code: null, size: fnSize(f) };
      funcs.push(rec);
      if (!rec.static) {
        if (gFuncs.has(f.name)) multi(f.name, gFuncs.get(f.name), { tu: tu.file, fn: f.name });
        else gFuncs.set(f.name, rec);
      }
    }
  }
  const vars = []; // entités de données
  for (const tu of tus) {
    for (const s of tu.globals) {
      if (s.lib) continue;
      if (s.extern && !s.defined && !s.init) continue;
      if (!s.defined && !s.init && !s.tentative) continue;
      const ent = { sym: s, name: s.name, tu: tu.file, type: s.type, size: Math.max(1, s.type.size), align: s.type.align || 1, staticLocal: !!s.staticLocal, fnName: s.fnName, init: s.init, initZero: s.initZero };
      if (!s.static && !s.staticLocal) {
        const prev = gVars.get(s.name);
        if (prev) {
          // gcc ≥ 10 (-fno-common) : deux définitions de la même globale → erreur
          errors.push({ kind: 'multiple', name: s.name, lines: [`/usr/bin/ld: ${objOf.get(tu.file)}:(.bss+0x0): multiple definition of \`${s.name}'; ${objOf.get(prev.tu)}:(.bss+0x0): first defined here`] });
          continue;
        }
        gVars.set(s.name, ent);
      }
      s.ent = ent;
      vars.push(ent);
    }
  }
  // références : fonctions et variables utilisées
  const undefRefs = [];
  const usedLib = new Map(), firstRef = new Map(); // variable static d'une fonction → rang de sa première utilisation
  for (const tu of tus) {
    const resolveSym = (s, where, loc, viaCall, args) => {
      if (s.kind === 'func') {
        if (s.defined && !s.lib) { if (s.static) return; return; }
        if (!s.static && gFuncs.has(s.name)) { s.link = gFuncs.get(s.name); return; }
        const impl = CC.LIBC[s.name];
        if (impl && (s.lib || s.implicit || !s.declaredByUser || true)) {
          // -lm : fonctions mathématiques (gcc calcule lui-même les appels à arguments constants)
          if (!(tu.lm !== undefined ? tu.lm : o.lm) && CC.NEEDS_LM.has(s.name) && !(viaCall && args && args.every((a) => evalStatic(a, { tu: tu.file, ps, parser: tu.parser }) !== null))) {
            undefRefs.push({ name: s.name, lm: true, fn: where, loc, file: tu.file });
          }
          usedLib.set(s.name, impl);
          s.libImpl = impl;
          return;
        }
        undefRefs.push({ name: s.name, fn: where, loc, file: tu.file });
        return;
      }
      if (s.kind === 'global') {
        if (s.ent) return;
        if (s.lib) return; // stdin, stdout, stderr
        if (gVars.has(s.name)) { s.ent = gVars.get(s.name); return; }
        undefRefs.push({ name: s.name, fn: where, loc, file: tu.file });
      }
    };
    for (const f of tu.funcs) {
      walkStmt(f.body, (e) => { if (e.op === 'var' && e.sym.staticLocal && !firstRef.has(e.sym)) firstRef.set(e.sym, firstRef.size); });
      walkStmt(f.body, (e) => {
        if (e.op === 'call' && e.fn && e.fn.op === 'addr' && e.fn.e && e.fn.e.op === 'var') {
          resolveSym(e.fn.e.sym, f.name, e.loc, true, e.args);
          e.fn.e._called = true;
        } else if (e.op === 'var' && !e._called) resolveSym(e.sym, f.name, e.loc, false);
      }, walkExprCode);
    }
    for (const s of tu.globals) {
      if (!s.init) continue;
      for (const it of s.init) if (it.cval && it.cval.k === 'addr') {
        const t = it.cval.target;
        if (t.kind === 'var' || t.kind === 'func') resolveSym(t.sym, s.name, s.tok, false);
      }
    }
  }
  // références indéfinies, présentées comme ld : un en-tête « in function » quand la fonction change,
  // et au plus 5 références de suite au même symbole (puis « more undefined references … follow »)
  {
    let lastKey = null, errName = null, errCount = 0, off = 0x9;
    for (const r of undefRefs) {
      if (r.name === errName) errCount++; else { errCount = 0; errName = r.name; }
      const tmp = objOf.get(r.file);
      const at = `${r.file}:(.text+0x${off.toString(16)})`;
      off += 5;
      const lines = [];
      if (errCount < 5) {
        const key = r.file + '\n' + r.fn;
        if (key !== lastKey) { lines.push(`/usr/bin/ld: ${tmp}: in function \`${r.fn}':`, `${at}: undefined reference to \`${r.name}'`); lastKey = key; }
        else lines.push(`/usr/bin/ld: ${at}: undefined reference to \`${r.name}'`);
      } else if (errCount === 5) {
        lines.push(`/usr/bin/ld: ${tmp}:${at}: more undefined references to \`${r.name}' follow`);
        lastKey = null;
      }
      errors.push({ kind: 'undefined', name: r.name, lm: !!r.lm, fn: r.fn, loc: r.loc, lines });
    }
  }
  // main
  const mainRec = gFuncs.get('main');
  if (!mainRec) {
    errors.unshift({ kind: 'nomain', name: 'main', lines: [
      '/usr/bin/ld: /usr/lib/gcc/x86_64-linux-gnu/13/../../../x86_64-linux-gnu/Scrt1.o: in function `_start\':',
      '(.text+0x1b): undefined reference to `main\''] });
  }
  if (errors.length && !o.noLink) return { errors }; // noLink : gcc -S, pas d'édition de liens
  // placement (adresses relatives à chaque segment)
  let textOff = 0;
  for (const r of funcs) { r.off = textOff; textOff += r.size; }
  let ro = 4; // _IO_stdin_used
  const strEnt = new Map(); // tu → [off]
  for (const tu of tus) {
    const offs = [];
    for (const b of tu.strings) { offs.push(ro); ro += b.length; }
    strEnt.set(tu.file, { offs, strings: tu.strings });
  }
  const cnst = (t) => t.cnst || (t.k === 'array' && cnst(t.of)); // const int t[3] : les cases sont constantes
  // ordre et alignement relevés sur gcc 13 -O0 : les globales dans l'ordre du fichier, puis les static des fonctions
  // (dans l'ordre d'utilisation ; celles qui ne servent jamais, en dernier et à l'envers) ; dans .bss, tous les static à la fin
  const rank = (v) => (v.staticLocal ? (firstRef.has(v.sym) ? firstRef.get(v.sym) : 1e6 - vars.indexOf(v)) : -1);
  let placed = [];
  for (const tu of tus) placed.push(...vars.filter((v) => v.tu === tu.file).map((v) => [rank(v), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]));
  for (const v of placed) {
    const isConst = cnst(v.type) && v.init && !(v.init.some((it) => it.cval && it.cval.k === 'addr'));
    const zero = !v.init || v.init.every((it) => (it.bytes ? it.bytes.every((b) => b === 0) : it.cval && it.cval.k !== 'addr' && (it.cval.k === 'flt' ? Object.is(it.cval.v, 0) : it.cval.v === 0n)));
    v.seg = isConst ? 'rodata' : zero ? 'bss' : 'data';
    v.al = v.align;
    if (ps === 8 && (v.type.k === 'array' || isAgg(v.type))) v.al = Math.max(v.al, v.size >= 32 ? 32 : v.size >= 16 ? 16 : v.size >= 8 ? 8 : 1);
  }
  const late = (v) => v.seg === 'bss' && !!(v.staticLocal || v.sym.static);
  placed = placed.filter((v) => !late(v)).concat(placed.filter(late));
  const put = (seg, off) => { for (const v of placed) if (v.seg === seg) { v.off = off = CC.alignUp(off, v.al); off += v.size; } return off; };
  ro = put('rodata', ro);
  const data = put('data', 0), bss = put('bss', 1); // « completed.0 » au début de .bss
  const prog = { M, T, tus, funcs, vars, placed, gFuncs, gVars, mainRec, strEnt, usedLib, siteCount: 0,
    sizes: { text: textOff, rodata: ro, data: CC.alignUp(data, 16), bss } };
  return { errors: [], prog };
}
function tmpName(file) {
  // nom de fichier temporaire stable façon gcc (/tmp/ccXXXXXX.o)
  let h = 5381;
  for (const ch of file) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0;
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let s = 'cc';
  for (let i = 0; i < 6; i++) { s += A[h % A.length]; h = Math.floor(h / A.length) + i * 7919; }
  return s;
}

/* ---------- chargement en mémoire (une fois par exécution : les adresses changent avec l'ASLR) ---------- */
function load(rt, prog) {
  const ps = rt.ps;
  const T = prog.T;
  const funcObj = new Map(); // rec → objet « fonction »
  const libObj = new Map();  // nom → objet
  for (const r of prog.funcs) {
    const a = rt.text.base + rt.textFirst + r.off;
    const o = rt.addStatic({ id: ++rt.objId, kind: 'func', base: a, size: r.size, end: a + r.size, seg: rt.text, st: LIVE, name: r.name, rec: r, hidden: true });
    funcObj.set(r, o);
    rt.funcByAddr.set(a, o);
  }
  // chaînes littérales (rodata)
  const strP = new Map();
  for (const [file, e] of prog.strEnt) {
    const arr = [];
    e.strings.forEach((b, i) => {
      const a = rt.rodata.base + e.offs[i];
      rt.rodata.u8.set(b, a - rt.rodata.base);
      const o = rt.addStatic({ id: ++rt.objId, kind: 'str', base: a, size: b.length, end: a + b.length, seg: rt.rodata, st: LIVE, name: null, text: CC.bytesStr ? CC.bytesStr(b.slice(0, -1)) : '', hidden: true });
      arr.push(P(a, o));
    });
    strP.set(file, arr);
  }
  // variables globales et static
  const bssBase = CC.alignUp(rt.dataStart + prog.sizes.data, 16);
  for (const v of prog.vars) {
    const seg = v.seg === 'rodata' ? rt.rodata : rt.data;
    const a = v.seg === 'rodata' ? rt.rodata.base + v.off : v.seg === 'data' ? rt.dataStart + v.off : bssBase + v.off;
    const nm = v.staticLocal ? v.name : v.name;
    v.obj = rt.addStatic({ id: ++rt.objId, kind: 'global', base: a, size: v.size, end: a + v.size, seg, st: LIVE, name: nm, type: v.type, fnName: v.staticLocal ? v.fnName : null, staticLocal: v.staticLocal, hidden: false });
    v.p = P(a, v.obj);
  }
  const libFunc = (name) => {
    if (libObj.has(name)) return libObj.get(name);
    const impl = CC.LIBC[name];
    let h = 0; for (const ch of name) h = (h * 131 + ch.charCodeAt(0)) >>> 0;
    const a = rt.libBase + 0x28000 + (h % 0x150000) * 16;
    const o = { id: ++rt.objId, kind: 'func', base: a, size: 16, end: a + 16, seg: rt.lib, st: LIVE, name, lib: { name, fn: impl }, hidden: true };
    rt.funcByAddr.set(a, o);
    libObj.set(name, o);
    return o;
  };
  const libVars = new Map();
  const libVarP = (name) => {
    if (libVars.has(name)) return libVars.get(name);
    let p = NULLP;
    if (rt.stdP && rt.stdP[name]) {
      const o = rt.libAlloc(ps, { name, kind: 'lib' });
      const pp = P(o.base, o);
      rt.st(pp, CC.LDK.ptr, ps, rt.stdP[name], null);
      p = pp;
    }
    libVars.set(name, p);
    return p;
  };
  const recOf = (sym) => {
    if (sym.def) return prog.funcs.find((r) => r.f === sym.def) || null;
    if (sym.link) return sym.link;
    return prog.gFuncs.get(sym.name) || null;
  };
  const ld = {
    recs: prog.funcs,
    varP(sym) {
      if (sym.ent && sym.ent.p) return sym.ent.p;
      if (sym.lib || rt.stdP[sym.name]) return libVarP(sym.name);
      const e = prog.gVars.get(sym.name);
      if (e) return e.p;
      throw new Error('Simulateur : variable globale introuvable ' + sym.name);
    },
    funcRef(sym) {
      const r = recOf(sym);
      if (r) return { rec: r };
      const o = libFunc(sym.name);
      return { lib: o.lib };
    },
    funcP(sym) {
      const r = recOf(sym);
      if (r) { const o = funcObj.get(r); return P(o.base, o); }
      const o = libFunc(sym.name);
      return P(o.base, o);
    },
    strP(file, sid) { return strP.get(file)[sid]; }
  };
  // valeurs initiales des globales
  for (const v of prog.vars) {
    const seg = v.obj.seg, i0 = v.obj.base - seg.base;
    seg.u8.fill(0, i0, i0 + v.size);
    seg.init.fill(1, i0, i0 + v.size);
    if (!v.init) continue;
    for (const it of v.init) {
      if (it.bytes) { const n = Math.min(it.bytes.length, it.size == null ? it.bytes.length : it.size); seg.u8.set(it.bytes.slice(0, n), i0 + it.off); continue; }
      const c = it.cval;
      const t = it.type;
      const a = v.obj.base + it.off, i = i0 + it.off;
      if (c.k === 'addr') {
        let p;
        const tg = c.target;
        if (tg.kind === 'str') p = ld.strP(tg.tu, tg.sid);
        else if (tg.kind === 'func') p = ld.funcP(tg.sym);
        else p = ld.varP(tg.sym);
        const q = P(p.a + c.off, p.o);
        if (ps === 8) { seg.dv.setUint32(i, q.a >>> 0, true); seg.dv.setUint32(i + 4, Math.floor(q.a / 4294967296) >>> 0, true); }
        else seg.dv.setUint32(i, q.a >>> 0, true);
        seg.prov.set(a, q);
        continue;
      }
      const k = CC.kindOf(t);
      let val = c.v;
      if (isFlt(t)) val = Number(c.k === 'int' ? Number(c.v) : c.v);
      else if (isPtr(t)) val = c.k === 'int' ? P(Number(BigInt.asUintN(64, c.v)), null) : P(0, null);
      else val = CC.canon(c.k === 'flt' ? BigInt(Math.trunc(c.v)) : c.v);
      const saveRo = seg.ro; seg.ro = false;
      rt.st(P(a, v.obj), k, t.size, val, null);
      seg.ro = saveRo;
    }
  }
  return ld;
}

/* ---------- arguments de main (en haut de la pile) ---------- */
function setupArgs(rt, args) {
  const ps = rt.ps, seg = rt.stack;
  let top = rt.stackTop - 0x10 - Math.floor(rt.rng() * 0x80) * 0x10;
  const objs = [];
  const strs = [];
  for (const s of args) {
    const b = CC.strBytes(s).concat([0]);
    top -= b.length;
    seg.u8.set(b, top - seg.base); seg.init.fill(1, top - seg.base, top - seg.base + b.length);
    const o = { id: ++rt.objId, kind: 'argv', base: top, size: b.length, end: top + b.length, seg, st: LIVE, name: `argv[${strs.length}]`, hidden: true };
    objs.push(o); strs.push(P(top, o));
  }
  top = Math.floor(top / 16) * 16 - 0x100; // environnement, vecteur auxiliaire…
  const n = args.length;
  const arrSize = (n + 1) * ps;
  top = Math.floor((top - arrSize) / 16) * 16;
  const arr = { id: ++rt.objId, kind: 'argv', base: top, size: arrSize, end: top + arrSize, seg, st: LIVE, name: 'argv', hidden: true };
  objs.push(arr);
  for (let i = 0; i <= n; i++) {
    const p = i < n ? strs[i] : NULLP;
    const a = top + i * ps;
    if (ps === 8) { seg.dv.setUint32(a - seg.base, p.a >>> 0, true); seg.dv.setUint32(a - seg.base + 4, Math.floor(p.a / 4294967296) >>> 0, true); }
    else seg.dv.setUint32(a - seg.base, p.a >>> 0, true);
    if (p.o) seg.prov.set(a, p);
  }
  seg.init.fill(1, top - seg.base, top - seg.base + arrSize);
  rt.argvObjs = objs;
  rt.sp = top - 0x10 - 0x80; // __libc_start_main et ses amis utilisent un peu de pile
  rt.sp = Math.floor(rt.sp / 16) * 16;
  junkStack(rt, rt.sp - 0x1800, rt.sp);
  return P(top, arr);
}

/* La pile sous main a déjà servi (chargeur dynamique, initialisation de la libc) : elle contient des
   « déchets », surtout des morceaux d'adresses et des zéros. Une variable locale non initialisée en hérite,
   comme avec le vrai gcc (les octets restent marqués « non initialisés » pour les avertissements). */
function junkStack(rt, from, to) {
  const seg = rt.stack, ps = rt.ps, r = rt.rng;
  if (from < seg.base) from = seg.base;
  for (let a = from; a + ps <= to; a += ps) {
    const x = r();
    let lo = 0, hi = 0;
    if (x < 0.42) continue;
    if (x < 0.72) { const v = rt.libBase + Math.floor(r() * 0x7f00); lo = v % 4294967296; hi = Math.floor(v / 4294967296); }
    else if (x < 0.86) { const v = rt.stackTop - 0x200 - Math.floor(r() * 0x4000) * 8; lo = v % 4294967296; hi = Math.floor(v / 4294967296); }
    else if (x < 0.95) lo = Math.floor(r() * 4096);
    else lo = Math.floor(r() * 4294967296);
    if (ps === 8) { seg.dv.setUint32(a - seg.base, lo >>> 0, true); seg.dv.setUint32(a - seg.base + 4, hi >>> 0, true); }
    else seg.dv.setUint32(a - seg.base, lo >>> 0, true);
  }
}

/* ---------- messages de fin ---------- */
const ABORT_MSG = {
  'stack-smash': '*** stack smashing detected ***: terminated\n',
  'double-free': 'free(): double free detected in tcache 2\n',
  'double-free-big': 'double free or corruption (!prev)\n',
  'invalid-free': 'free(): invalid pointer\n',
  'invalid-realloc': 'realloc(): invalid pointer\n',
  'realloc-freed': 'realloc(): invalid pointer\n',
  'bad-size': 'free(): invalid size\n',
  'file-closed': 'free(): double free detected in tcache 2\n',
  'file-freed': 'free(): double free detected in tcache 2\n'
};

/* ---------- un processus prêt à démarrer ---------- */
// opts : {seed, args:['./a.out', …], aslr, failAlloc, env}
CC.loadProcess = function (prog, opts) {
  prog.siteCount = prog.siteCount || 0;
  const rt = new CC.Runtime(prog, { seed: opts.seed, aslr: opts.aslr, failAlloc: opts.failAlloc, env: opts.env });
  rt.mapSegments(prog.sizes);
  CC.setupLibc(rt, { progName: opts.args[0] });
  const ld = load(rt, prog);
  new CC.Gen(rt, prog, ld).compileAll();
  const argv = setupArgs(rt, opts.args);
  const main = prog.mainRec;
  const site = prog.mainSite || (prog.mainSite = { id: 0, loc: { file: main.tu, line: main.f.line, col: 1 }, fn: '__libc_start_call_main' });
  const np = main.f.params.length;
  rt.boot = { prog, opts: Object.assign({}, opts, { seed: rt.seed }), mainRec: main, mainSite: site, mainArgs: np >= 2 ? [opts.args.length, argv] : np === 1 ? [opts.args.length] : [] };
  return rt;
};
CC.ABORT_MSG = ABORT_MSG;

/* ---------- exécution d'un programme (et de tous ses fils) ----------
   opts : {stdin, stdinClosed, args:[…], files:[{name,data}], seed, aslr, tty, progName, sched, maxSteps, maxMs, maxOut, others:[{name, prog}], failAlloc, onTick, events} */
const textOf = (chunks, fd) => { const b = []; for (const c of chunks) if (fd === null || c.fd === fd) for (const x of c.bytes) b.push(x); return CC.decodeUtf8(b); };
CC.run = function (prog, opts) {
  opts = opts || {};
  const k = new CC.Kernel({ seed: opts.seed, sched: opts.sched, files: opts.files, now: opts.now, keep: opts.keep, onTick: opts.onTick, onEvent: opts.onEvent, maxProcs: opts.maxProcs || 150 });
  if (opts.setup) opts.setup(k);
  const chunks = [];
  let total = 0, over = false;
  const max = opts.maxOut || 200000;
  const tty = new CC.Tty(k, { echo: opts.echoInput !== false, out: (b, p, fd) => { if (total >= max) { over = true; return; } total += b.length; chunks.push({ fd, bytes: b.slice(), pid: p.pid, t: k.clock, step: k.steps }); if (opts.onOutput) opts.onOutput(fd, b, p); } });
  const inp = CC.strBytes(opts.stdin || '');
  for (let i = 0; i < inp.length;) { let j = inp.indexOf(10, i); j = j < 0 ? inp.length : j + 1; tty.feed(inp.slice(i, j)); i = j; }
  if (opts.stdinClosed) tty.eof = -1;
  const exe = { prog };
  const name = opts.progName || './a.out';
  k.vfs.put(CC.normPath(CC.HOME + '/tp', name), { exe, mode: 0o755, size: 16056 });
  for (const o of opts.others || []) k.vfs.put(CC.normPath(CC.HOME + '/tp', o.name), { exe: { prog: o.prog }, mode: 0o755, size: 16056 });
  // le terminal : un shell, qui lance le programme
  const bash = k.proc(k.term, { comm: 'bash', args: ['bash'], sys: true, state: 'S', tty, cwd: CC.HOME + '/tp' });
  bash.sid = bash.pgid = bash.pid;
  const ofs = [new CC.Ofd('tty', 2, { tty }), new CC.Ofd('tty', 2, { tty }), new CC.Ofd('tty', 2, { tty })];
  if (opts.tty === false) { const pipe = (fd) => { const t = new CC.Tty(k, { out: tty.out }); void fd; const o = new CC.Ofd('sortie', 1, { tty: t }); return o; }; ofs[1] = pipe(1); }
  const res = { exitCode: null, signal: null, trap: null, steps: 0, events: [], needInput: false, timeout: false, internal: null };
  let p;
  try { p = k.spawn(bash, name, [name].concat(opts.args || []), { exe, pgid: 0, tty, fds: ofs.map((of, i) => [i, { of }]), opts: { aslr: opts.aslr, failAlloc: opts.failAlloc } }); } catch (e) { res.internal = e.message || String(e); res.internalStack = e.stack; res.exitCode = 1; res.stdout = res.stderr = res.terminal = ''; return res; }
  tty.fg = p.pgid;
  if (opts.spawned) opts.spawned(k, p);
  // autres programmes lancés dans leur propre terminal (Alice et Bob), et actions extérieures datées (kill tapé ailleurs…)
  const peers = [], acts = (opts.at || []).map(([s, f]) => [s * 1e6, () => f(k, p, peers)]);
  for (const q of opts.peers || []) {
    const pr = { name: q.name, chunks: [], p: null };
    const t2 = new CC.Tty(k, { echo: false, out: (b, pp, fd) => { total += b.length; if (total > max) over = true; pr.chunks.push({ fd, bytes: b.slice() }); } });
    for (const l of (q.stdin || '').split(/(?<=\n)/)) if (l) t2.feed(CC.strBytes(l));
    if (q.stdinClosed !== false) t2.eof = -1;
    peers.push(pr);
    acts.push([(q.delay || 0) * 1e6, () => { const f3 = [0, 1, 2].map((n) => { const of = new CC.Ofd('tty', 2, { tty: t2 }); return [n, { of }]; }); pr.p = k.spawn(bash, q.name, [q.name].concat(q.args || []), { exe: { prog: q.prog }, pgid: 0, tty: t2, fds: f3 }); t2.fg = pr.p.pgid; }]);
  }
  acts.sort((a, b) => a[0] - b[0]);
  const stop = opts.stop || (() => over || (!acts.length && !k.userProcs().length));
  const base = { maxOps: opts.maxSteps || 3e6, maxMs: opts.maxMs || 4000, stop };
  let why;
  for (;;) {
    const lim = acts.length ? acts[0][0] : opts.until != null ? opts.until * 1e6 : null;
    why = k.run(Object.assign({}, base, { until: lim }));
    if ((why === 'idle' || why === 'input') && acts.length) { k.clock = Math.max(k.clock, lim); why = 'time'; }
    if (why === 'time' && acts.length) { acts.shift()[1](); continue; }
    break;
  }
  res.why = why; res.k = k; res.pid = p.pid;
  res.out = chunks;
  res.stdout = textOf(chunks, 1); res.stderr = textOf(chunks, 2); res.terminal = textOf(chunks, null);
  if (p.exit) {
    if (p.exit.sig) { res.exitCode = 128 + p.exit.sig; res.signal = { sig: CC.SIGNAME[p.exit.sig], num: p.exit.sig, shell: CC.SIGTEXT[p.exit.sig] + (p.exit.core ? ' (core dumped)' : '') }; res.shell = res.signal.shell; } else res.exitCode = p.exit.code;
  }
  res.trap = p.trap || null; res.steps = k.steps; res.clock = k.clock; res.exitedAt = p.end;
  res.kevents = k.events;
  if (k.internal) { res.internal = k.internal.steps ? null : k.internal.message; res.internalStack = k.internal.stack; if (k.internal.steps) res.timeout = true; }
  res.outputLimit = over;
  if (why === 'ops' || over) res.timeout = true;
  if (why === 'input') { res.needInput = true; }
  // ce qui reste : processus bloqués pour toujours, orphelins, zombies
  const all = [...k.dead, ...k.procs.values()].filter((q) => !q.sys);
  res.procs = all;
  res.alive = all.filter((q) => q.alive);
  res.blocked = why === 'idle' || why === 'input' ? res.alive.filter((q) => q.threads.some((t) => t.state === 'block')).map((q) => ({ pid: q.pid, comm: q.comm, main: q === p, stopped: q.stopped, waits: q.threads.filter((t) => t.state === 'block' && t.wait).map((t) => ({ n: t.n, desc: t.wait.desc, kind: t.wait.kind, line: q.rt && t.frames && t.frames.length ? t.frames[t.frames.length - 1].line : 0 })) })) : [];
  res.deadlock = why === 'idle' && res.blocked.length > 0;
  res.orphans = all.filter((q) => q.orphan);
  // zombie : mort, et resté longtemps sans wait (ou jamais attendu par un père qui a continué à vivre)
  res.zombies = all.filter((q) => (q.state === 'Z') || q.neverWaited || (q.reaped && q.reaped - q.end > 1.2e6));
  for (const q of all) { const ev = q.events || (q.rt && q.rt.events) || []; for (const e of ev) res.events.push(Object.assign({ pid: q.pid }, e)); }
  res.files = k.vfs;
  res.peers = peers.map((q) => ({ name: q.name, pid: q.p && q.p.pid, stdout: textOf(q.chunks, 1), text: textOf(q.chunks, null), exit: q.p && q.p.exit }));
  if (!opts.keep) for (const q of all) q.rt = null;
  return res;
};

/* ---------- raccourci : compiler puis exécuter ---------- */
CC.exec = function (src, opts) {
  opts = opts || {};
  const files = typeof src === 'string' ? [{ name: opts.file || 'main.c', src }] : src;
  const b = CC.build(files, opts);
  if (!b.ok) return { build: b, run: null };
  return { build: b, run: CC.run(b.prog, opts) };
};

/* décodage UTF-8 tolérant (octets invalides → caractère de remplacement) */
CC.decodeUtf8 = function (bytes) {
  if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8', { fatal: false }).decode(Uint8Array.from(bytes));
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return s;
};

})(typeof globalThis !== 'undefined' ? globalThis : this);
