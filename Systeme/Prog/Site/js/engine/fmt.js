/* Révisions Prog Système : moteur « C simulé ».
   fmt.js : chaînes de format de printf/scanf.
   - analyse des directives (%-08.3ld…)
   - vérifications à la compilation (comme -Wformat de gcc)
   - formatage exact des nombres (arrondi identique à la glibc, y compris %f/%e/%g) */
(function (G) {
'use strict';
const CC = G.CC;
const { isInt, isFlt, isPtr, isAgg, isVoid } = CC.ty;

/* ---------- analyse d'une chaîne de format ---------- */
// bytes : tableau d'octets (sans le 0 final). Renvoie [{lit} | {dir}]
function parseFormat(bytes, kind) {
  const out = [];
  let i = 0, lit = [];
  const n = bytes.length;
  const flushLit = () => { if (lit.length) { out.push({ lit }); lit = []; } };
  while (i < n) {
    const c = bytes[i];
    if (c !== 37) { lit.push(c); i++; continue; }
    const start = i;
    i++;
    if (bytes[i] === 37) { lit.push(37); i++; continue; }
    flushLit();
    const d = { start, flags: '', width: null, prec: null, len: '', conv: '', suppress: false, set: null };
    if (kind === 'scanf' && bytes[i] === 42) { d.suppress = true; i++; }
    if (kind === 'printf') {
      while (i < n && '-+ #0\''.includes(String.fromCharCode(bytes[i]))) { d.flags += String.fromCharCode(bytes[i]); i++; }
    }
    if (bytes[i] === 42 && kind === 'printf') { d.width = '*'; i++; }
    else { let w = ''; while (i < n && bytes[i] >= 48 && bytes[i] <= 57) w += String.fromCharCode(bytes[i++]); if (w) d.width = parseInt(w, 10); }
    if (kind === 'printf' && bytes[i] === 46) {
      i++;
      if (bytes[i] === 42) { d.prec = '*'; i++; }
      else { let p = ''; if (bytes[i] === 45) { p = '-'; i++; } while (i < n && bytes[i] >= 48 && bytes[i] <= 57) p += String.fromCharCode(bytes[i++]); d.prec = p === '-' || p === '' ? 0 : Math.max(-1, parseInt(p, 10)); if (d.prec < 0) d.prec = null; }
    }
    const lc = () => String.fromCharCode(bytes[i]);
    if (i < n) {
      if (lc() === 'h') { i++; if (lc() === 'h') { i++; d.len = 'hh'; } else d.len = 'h'; }
      else if (lc() === 'l') { i++; if (lc() === 'l') { i++; d.len = 'll'; } else d.len = 'l'; }
      else if ('Lqjzt'.includes(lc())) { d.len = lc() === 'q' ? 'll' : lc(); i++; }
    }
    if (i >= n) { d.conv = ''; d.end = i; d.text = bytesStr(bytes.slice(start, i)); d.trailing = true; out.push({ dir: d }); break; }
    d.conv = lc(); i++;
    if (kind === 'scanf' && d.conv === '[') {
      const setStart = i;
      let neg = false;
      if (bytes[i] === 94) { neg = true; i++; }
      if (bytes[i] === 93) i++;
      while (i < n && bytes[i] !== 93) i++;
      const body = bytes.slice(setStart + (neg ? 1 : 0), i);
      d.setText = bytesStr(bytes.slice(setStart, i));
      i++;
      d.set = { neg, chars: expandSet(body) };
    }
    d.end = i;
    d.text = bytesStr(bytes.slice(start, i));
    // nom de la directive tel que gcc l'écrit dans ses messages : % + modificateur de longueur + conversion
    d.gname = ('%' + d.len + d.conv + (d.conv === '[' ? d.setText : '')).replace(/\n/g, '\n   ');
    out.push({ dir: d });
  }
  flushLit();
  return out;
}
function expandSet(body) {
  const s = new Set();
  for (let k = 0; k < body.length; k++) {
    if (body[k + 1] === 45 && k + 2 < body.length && body[k + 2] >= body[k]) { for (let c = body[k]; c <= body[k + 2]; c++) s.add(c); k += 2; }
    else s.add(body[k]);
  }
  return s;
}
const bytesStr = (b) => { try { return new TextDecoder().decode(new Uint8Array(b)); } catch (e) { return String.fromCharCode.apply(null, b); } };
CC.parseFormat = parseFormat;
CC.bytesStr = bytesStr;

/* ---------- vérifications à la compilation ---------- */
const PRINTF_FNS = { printf: 0, fprintf: 1, sprintf: 1, snprintf: 2, dprintf: 1 };
const SCANF_FNS = { scanf: 0, fscanf: 1, sscanf: 1 };

// type attendu (description gcc + prédicat) pour une directive printf
function printfExpect(d, T, M) {
  const c = d.conv, len = d.len;
  const intName = { '': 'int', hh: 'int', h: 'int', l: 'long int', ll: 'long long int', z: 'signed size_t', j: 'intmax_t', t: 'ptrdiff_t', L: 'long long int' };
  const uintName = { '': 'unsigned int', hh: 'unsigned int', h: 'unsigned int', l: 'long unsigned int', ll: 'long long unsigned int', z: 'size_t', j: 'uintmax_t', t: 'ptrdiff_t', L: 'long long unsigned int' };
  const sizeOf = { '': 4, hh: 4, h: 4, l: M.long, ll: 8, z: M.ptr, j: 8, t: M.ptr, L: 8 };
  switch (c) {
    case 'd': case 'i':
      return { name: intName[len], test: (t) => isInt(t) && t.size <= 4 === (sizeOf[len] <= 4) && (sizeOf[len] <= 4 || t.size === sizeOf[len]), kind: 'int', fix: fixFor };
    case 'u': case 'x': case 'X': case 'o':
      return { name: uintName[len], test: (t) => isInt(t) && (sizeOf[len] <= 4 ? t.size <= 4 : t.size === sizeOf[len]), kind: 'int' };
    case 'c': return { name: len === 'l' ? 'wint_t' : 'int', test: (t) => isInt(t) && t.size <= 4, kind: 'int' };
    case 'f': case 'F': case 'e': case 'E': case 'g': case 'G': case 'a': case 'A':
      return { name: len === 'L' ? 'long double' : 'double', test: (t) => isFlt(t) && (len === 'L' ? t.name === 'long double' : t.name !== 'long double'), kind: 'float' };
    case 's': return { name: len === 'l' ? 'wchar_t *' : 'char *', test: (t) => isPtr(t) && (len === 'l' ? isInt(t.to) && t.to.size === 4 : (t.to.isChar && !t.to.isBool)), kind: 'ptr' };
    case 'p': return { name: 'void *', test: (t) => isPtr(t), kind: 'ptr' };
    case 'n': {
      const nn = { '': 'int', hh: 'signed char', h: 'short int', l: 'long int', ll: 'long long int', z: 'signed size_t', j: 'intmax_t', t: 'ptrdiff_t', L: 'long long int' }[len];
      const nz = { '': 4, hh: 1, h: 2, l: M.long, ll: 8, z: M.ptr, j: 8, t: M.ptr, L: 8 }[len];
      return { name: nn + ' *', test: (t) => isPtr(t) && isInt(t.to) && t.to.size === nz, kind: 'ptr' };
    }
  }
  return null;
}
function fixFor() { return null; }
function scanfExpect(d, T, M) {
  const c = d.conv, len = d.len;
  const sz = { '': 4, hh: 1, h: 2, l: M.long, ll: 8, z: M.ptr, j: 8, t: M.ptr, L: 8 }[len];
  const iname = { '': 'int', hh: 'char', h: 'short int', l: 'long int', ll: 'long long int', z: 'size_t', j: 'intmax_t', t: 'ptrdiff_t', L: 'long long int' }[len];
  const uname = { '': 'unsigned int', hh: 'unsigned char', h: 'short unsigned int', l: 'long unsigned int', ll: 'long long unsigned int', z: 'size_t', j: 'uintmax_t', t: 'ptrdiff_t', L: 'long long unsigned int' }[len];
  switch (c) {
    case 'd': case 'i': return { name: (len === 'hh' ? 'signed char' : iname) + ' *', test: (t) => isPtr(t) && isInt(t.to) && t.to.size === sz && !t.to.isBool, kind: 'ptr', toName: iname };
    case 'u': case 'x': case 'X': case 'o': return { name: uname + ' *', test: (t) => isPtr(t) && isInt(t.to) && t.to.size === sz, kind: 'ptr' };
    case 'f': case 'F': case 'e': case 'E': case 'g': case 'G': case 'a': {
      const nm = len === 'l' ? 'double' : len === 'L' ? 'long double' : 'float';
      return { name: nm + ' *', test: (t) => isPtr(t) && isFlt(t.to) && t.to.name === nm, kind: 'ptr' };
    }
    case 's': case 'c': case '[': return { name: 'char *', test: (t) => isPtr(t) && t.to.isChar, kind: 'ptr' };
    case 'p': return { name: 'void **', test: (t) => isPtr(t) && isPtr(t.to), kind: 'ptr' };
    case 'n': return { name: 'int *', test: (t) => isPtr(t) && isInt(t.to) && t.to.size === 4, kind: 'ptr' };
  }
  return null;
}
function frType(name) { return name; }
// sous l'avertissement, gcc nomme le type réel derrière les typedef standard
function lblName(name) {
  return name.replace(/^(signed size_t|intmax_t|ptrdiff_t)\b/, 'long int').replace(/^(size_t|uintmax_t)\b/, 'long unsigned int');
}

/* correction proposée par gcc 13 (« %ld », « %s »…) : d'abord la même conversion avec une autre
   longueur, sinon la première conversion du tableau de gcc qui accepte le type de l'argument */
const LENS = ['', 'hh', 'h', 'l', 'll', 'L', 'z', 't', 'j'];
// options permises par conversion (w = largeur, p = précision), d'après gcc
const PF_FLAGS = { d: "-wp0 +'", i: "-wp0 +'", o: '-wp0#', u: "-wp0'", x: '-wp0#', X: '-wp0#', f: "-wp0 +#'", F: "-wp0 +#'", e: '-wp0 +#', E: '-wp0 +#', g: "-wp0 +#'", G: "-wp0 +#'", a: '-wp0 +#', A: '-wp0 +#', c: '-w', s: '-wp', p: '-w', n: '' };
const PF_GROUPS = ['di', 'oxX', 'u', 'fgeE', 'aA', 'F', 'c', 's', 'p', 'n'];
const SF_GROUPS = ['di', 'oxX', 'u', 'efgEaAFG', 'c', 's', '[', 'p', 'n'];
function suggestDirective(d, at, kind, T, M) {
  const groups = kind === 'printf' ? PF_GROUPS : SF_GROUPS;
  const fits = (conv, len) => {
    if (kind === 'scanf' && 'cs['.includes(conv) && len === 'l') return isPtr(at) && isInt(at.to) && at.to.size === 4 && !at.to.isChar;
    if (kind === 'scanf' && 'cs['.includes(conv) && len !== '') return false;
    if (conv === 'p') return kind === 'printf' ? len === '' && isPtr(at) && isVoid(at.to) : len === '' && isPtr(at) && isPtr(at.to) && isVoid(at.to.to);
    if (conv === 'n') return false;
    if (kind === 'printf' && conv === 'c' && len === 'l') return false;
    const ex = (kind === 'printf' ? printfExpect : scanfExpect)({ conv, len }, T, M);
    return !!(ex && ex.test(at));
  };
  const tryGroup = (g) => { for (const len of LENS) if (fits(g[0], len)) return { conv: g[0], len }; return null; };
  let r = null;
  const own = groups.find((g) => g.includes(d.conv));
  if (own) { r = tryGroup(own); if (r) r.conv = d.conv; }
  if (!r) for (const g of groups) { r = tryGroup(g); if (r) break; }
  if (!r) return null;
  let txt = '%';
  if (kind === 'printf') {
    txt += d.flags || '';
    if (d.width != null) txt += d.width;
    if (d.prec != null) txt += '.' + (d.prec === '*' ? '*' : d.prec);
  } else {
    if (d.suppress) txt += '*';
    if (d.width != null) txt += d.width;
  }
  return txt + r.len + r.conv;
}
const noQuotes = (s) => String(s).replace(/'/g, '');

CC.checkCall = function (P, node) {
  const name = node.name;
  const sym = node.sym;
  if (!sym || !(sym.lib || sym.libLike)) {
    if (sym && !sym.lib && (name === 'printf' || name === 'scanf')) { /* fonction de l'utilisateur */ }
    if (!sym || !sym.lib) return;
  }
  const T = P.T, M = P.M;
  const args = node.args;
  const raw = node.rawArgs;
  // printf / scanf
  const pf = PRINTF_FNS[name], sf = SCANF_FNS[name];
  if (pf != null || sf != null) {
    const fi = pf != null ? pf : sf;
    const kind = pf != null ? 'printf' : 'scanf';
    const fa = args[fi];
    if (!fa) return;
    const lit = fa.op === 'decay' && fa.e.op === 'str' ? fa.e : (fa.op === 'conv' && fa.e.op === 'decay' && fa.e.e.op === 'str' ? fa.e.e : null);
    if (!lit) {
      if (args.length === fi + 1 && kind === 'printf' && !(fa.op === 'decay' && fa.e.op === 'str')) {
        P.warn(fa.loc, 'format-security', `printf(${CC.exprName(fa)}) sans format : si la chaîne contient un « % », le programme lira n'importe quoi. Écris printf("%s", ${CC.exprName(fa)}).`, 'format not a string literal and no format arguments');
      }
      return;
    }
    const bytes = lit.bytes.slice(0, -1);
    const dirs = parseFormat(bytes, kind).filter((x) => x.dir).map((x) => x.dir);
    let ai = fi + 1;
    const fmtLoc = lit.loc;
    const spans = node.argSpans || [];
    // plage d'un argument (sur la même ligne que le format) pour le soulignement façon gcc
    const argRange = (k) => { const sp = spans[k]; return sp && sp.line === fmtLoc.line && sp.eline === sp.line ? { file: sp.file, line: sp.line, col: sp.col, ecol: sp.ecol } : null; };
    for (const d of dirs) {
      const cm = lit.cmap;
      // gcc place le caret sur la lettre de conversion (pour %[...], sur le dernier caractère avant « ] »)
      const ce = d.conv === '[' && d.end - 2 > d.start ? d.end - 2 : d.end - 1;
      const dloc = cm && d.end - 1 < cm.length
        ? { file: fmtLoc.file, line: fmtLoc.line, col: cm[ce], ecol: ce === d.end - 1 ? cm[ce] + 1 : cm[d.end - 1], rcol: cm[d.start] }
        : { file: fmtLoc.file, line: fmtLoc.line, col: fmtLoc.col + 1 + d.start, ecol: fmtLoc.col + 1 + d.end };
      if (d.trailing) { P.warn(dloc, 'format=', 'Un « % » seul à la fin du format : pour afficher le caractère %, écris « %% ».', "spurious trailing '%' in format"); continue; }
      const ex = kind === 'printf' ? printfExpect(d, T, M) : scanfExpect(d, T, M);
      if (!ex) {
        P.warn(dloc, 'format=', `Conversion « %${d.conv} » inconnue dans le format. Les plus courantes : %d (int), %f (double), %c (char), %s (chaîne), %p (adresse), %zu (size_t).${d.conv === ' ' ? ' Pour afficher %, écris %%.' : ''}`, `unknown conversion type character '${d.conv}' in format`);
        continue;
      }
      if (kind === 'printf') {
        // options incompatibles avec la conversion (« # » avec %d, « 0 » avec %s, précision avec %c…)
        const okFlags = PF_FLAGS[d.conv] || '';
        const cloc = { file: dloc.file, line: dloc.line, col: dloc.col, ecol: dloc.col + 1 };
        const used = [];
        for (const f of d.flags) {
          if (f === '\'' || used.includes(f)) continue;
          if (!okFlags.includes(f)) P.warn(cloc, 'format=', `L'option « ${f} » n'a pas de sens avec %${d.conv} : elle est ignorée.`, `'${f}' flag used with '%${d.len}${d.conv}' gnu_printf format`);
          else used.push(f);
        }
        if (d.width != null && !okFlags.includes('w')) P.warn(cloc, 'format=', `Une largeur n'a pas de sens avec %${d.conv}.`, `field width used with '%${d.len}${d.conv}' gnu_printf format`);
        if (d.prec != null && !okFlags.includes('p')) P.warn(cloc, 'format=', `Une précision (le « .${d.prec} ») n'a pas de sens avec %${d.conv} : elle est ignorée.`, `precision used with '%${d.len}${d.conv}' gnu_printf format`);
        const sloc = lit.tokLoc || fmtLoc;
        if (used.includes(' ') && used.includes('+')) P.warn(sloc, 'format=', 'Les options « espace » et « + » ensemble : l\'espace est ignoré.', "' ' flag ignored with '+' flag in gnu_printf format");
        if (used.includes('0') && used.includes('-')) P.warn(sloc, 'format=', 'Les options « 0 » et « - » ensemble : le 0 est ignoré (on ne peut pas compléter avec des zéros à droite).', "'0' flag ignored with '-' flag in gnu_printf format");
        for (const star of ['width', 'prec']) if (d[star] === '*') {
          const a = args[ai];
          if (!a) { P.warn(dloc, 'format=', `Le « * » du format attend un argument int (la ${star === 'width' ? 'largeur' : 'précision'}) qui manque.`, `field ${star === 'width' ? 'width' : 'precision'} specifier '*' expects a matching 'int' argument`); }
          else if (!(isInt(a.type) && a.type.size <= 4)) P.warn(a.loc, 'format=', `Le « * » attend un int, pas ${CC.typeStr(a.type)}.`, `field ${star === 'width' ? 'width' : 'precision'} specifier '*' expects argument of type 'int', but argument ${ai + 1} has type ${CC.gt(a.type)}`);
          ai++;
        }
      }
      if (d.suppress) continue;
      const a = args[ai];
      if (!a) {
        P.warn(dloc, 'format=', `Le format contient « ${d.text} » mais il n'y a pas d'argument correspondant : ${kind === 'printf' ? 'printf affichera une valeur au hasard' : 'scanf écrira à une adresse au hasard'} !`, `format '${d.gname}' expects a matching '${ex.name}' argument`,
          { labels: [{ line: dloc.line, col: dloc.col, text: lblName(ex.name) }] });
        ai++;
        continue;
      }
      if (!ex.test(a.type)) {
        const at = a.type;
        let fr = `« ${d.text} » attend ${frType(ex.name)} mais l'argument ${ai + 1} est de type ${CC.typeStr(at)}.`;
        if (kind === 'printf') {
          if (isFlt(at) && 'diuxXoc'.includes(d.conv)) fr += ' Pour un réel (double), utilise %f (ou %.2f pour 2 décimales).';
          else if (isInt(at) && 'feEgG'.includes(d.conv)) fr += ' Pour un entier, utilise %d. (printf ne convertit PAS l\'entier en réel : il affichera n\'importe quoi.)';
          else if (isInt(at) && at.size === 8 && 'diuxXo'.includes(d.conv)) fr += at.td === 'size_t' || (!at.signed && at.size === M.ptr) ? ' Pour un size_t (résultat de sizeof ou strlen), utilise %zu.' : ' Pour un long, utilise %ld.';
          else if (isInt(at) && d.conv === 's') fr += at.size <= 4 ? ' Pour un caractère, utilise %c. Pour un nombre, %d.' : '';
          else if (isPtr(at) && 'diuxX'.includes(d.conv)) fr += at.to.isChar ? ' Pour une chaîne, utilise %s.' : ' Pour une adresse, utilise %p. Pour la valeur pointée, mets une étoile : *' + CC.exprName(a) + '.';
          else if (isInt(at) && d.conv === 'p') fr += ' %p affiche une ADRESSE : passe &' + CC.exprName(a) + ' ou un pointeur.';
        } else {
          if (!isPtr(at)) fr += a.op === 'var' || (a.op === 'conv' && a.e.op === 'var') ? ` scanf a besoin de l'ADRESSE de la variable pour la remplir : écris « &${CC.exprName(a)} ».` : ' scanf a besoin d\'une adresse (&variable).';
          else if (d.conv === 's' && at.to.k === 'array') fr += ` Pour une chaîne (tableau de char), pas de & : écris simplement « ${CC.exprName(a.e || a).replace(/^&/, '')} ».`;
          else if ('fFeEgG'.includes(d.conv) && isFlt(at.to) && at.to.name === 'double' && d.len === '') fr += ' Pour lire un double avec scanf, il faut « %lf » (« %f » est pour les float).';
          else if ('fFeEgG'.includes(d.conv) && isFlt(at.to) && at.to.name === 'float' && d.len === 'l') fr += ' Pour lire un float, utilise « %f » (« %lf » est pour les double).';
          else if (d.conv === 'd' && isInt(at.to) && at.to.size !== 4) fr += at.to.isChar ? ' Pour lire un caractère, utilise %c (avec un espace avant : " %c").' : ' La taille ne correspond pas.';
          else if (d.conv === 'c' && isInt(at.to) && !at.to.isChar) fr += ' %c écrit UN octet : la variable doit être un char.';
        }
        const ar = argRange(ai);
        const labels = [{ line: dloc.line, col: dloc.col, text: lblName(ex.name) }];
        if (ar) labels.push({ line: ar.line, col: ar.col, text: noQuotes(CC.gt(at)) });
        const sug = suggestDirective(d, at, kind, T, M);
        P.warn(dloc, 'format=', fr, `format '${d.gname}' expects argument of type '${ex.name}', but argument ${ai + 1} has type ${CC.gt(at)}`,
          Object.assign({ fmtLoc: dloc, argLoc: a.loc, labels, ranges: ar ? [ar] : [] }, sug ? { fixit: sug, fixcol: dloc.rcol || dloc.col } : {}));
      }
      ai++;
    }
    if (ai < args.length) P.warn(fmtLoc, 'format-extra-args', `Il y a plus d'arguments que de « % » dans le format : l'argument ${ai + 1} (${CC.exprName(args[ai])}) ne sera pas utilisé.`, 'too many arguments for format');
    if (kind === 'scanf' && bytes.length && bytes[bytes.length - 1] === 10) P.hint(fmtLoc, 'Le « \\n » à la fin du format de scanf ne lit pas « juste un retour à la ligne » : il attend la PROCHAINE saisie non vide. Enlève-le.');
    if (kind === 'scanf') for (const d of dirs) if (d.conv === 's' && d.width == null && !P.sys) { P.hint(fmtLoc, `« %s » dans scanf ne limite pas la longueur : si on tape un mot plus long que le tableau, ça déborde. Écris par ex. « %${19}s » pour un tableau de 20 char.`); break; }
    return;
  }
  if (name === 'free' && args[0]) {
    let a = args[0];
    if (a.op === 'conv') a = a.e;
    let obj = null;
    if (a.op === 'addr' && a.e.op === 'var' && !isPtr(a.e.type)) obj = a.e.sym;
    else if (a.op === 'decay' && a.e.op === 'var') obj = a.e.sym;
    if (obj && obj.kind !== 'func') P.warn(node.loc, 'free-nonheap-object', `free() ne s'utilise QUE sur une adresse obtenue avec malloc/calloc/realloc. « ${obj.name} » n'a pas été alloué dynamiquement : le programme plantera.`, `'free' called on unallocated object '${obj.name}'`);
  }
  if ((name === 'strcpy' || name === 'strcat') && args[0] && args[1]) {
    const dst = args[0].op === 'decay' && args[0].e.op === 'var' ? args[0].e : null;
    const src = args[1].op === 'decay' && args[1].e.op === 'str' ? args[1].e : (args[1].op === 'conv' && args[1].e.op === 'decay' && args[1].e.e.op === 'str' ? args[1].e.e : null);
    if (dst && src && dst.type.k === 'array' && dst.type.n != null && name === 'strcpy' && src.bytes.length > dst.type.n) {
      P.warn(node.loc, 'stringop-overflow', `strcpy copie ${src.bytes.length} octets (${src.bytes.length - 1} caractères + '\\0') dans « ${dst.sym.name} » qui n'en contient que ${dst.type.n} : débordement de tableau !`, `'strcpy' writing ${src.bytes.length} bytes into a region of size ${dst.type.n} overflows the destination`);
    }
  }
  if ((name === 'malloc' || name === 'calloc' || name === 'realloc') && !P.sys) {
    const sizeArgs = name === 'malloc' ? [args[0]] : name === 'calloc' ? [args[0], args[1]] : [args[1]];
    const findSizeofPtr = (e) => {
      if (!e) return null;
      if (e.op === 'num' && e.isSizeof && e.sizeofExpr && isPtr(e.sizeofExpr.type) && e.sizeofExpr.op === 'var') return e.sizeofExpr;
      if (e.op === 'num' && e.folded) return findSizeofPtr(e.folded.l) || findSizeofPtr(e.folded.r);
      if (e.op === 'bin') return findSizeofPtr(e.l) || findSizeofPtr(e.r);
      if (e.op === 'conv') return findSizeofPtr(e.e);
      return null;
    };
    for (const a of sizeArgs) {
      const v = findSizeofPtr(a);
      if (v) { P.hint(a.loc, `sizeof(${v.sym.name}) est la taille du POINTEUR ${v.sym.name} (${M.ptr} octets), pas de ce qu'il pointe. Tu voulais sans doute sizeof(*${v.sym.name}) (taille d'une case).`); break; }
    }
  }
};

/* ---------- formatage exact des réels ---------- */
const F64 = new Float64Array(1), U32 = new Uint32Array(F64.buffer);
function decompose(x) {
  // x fini, > 0 : renvoie {m: BigInt, e: int} avec x = m * 2^e
  F64[0] = x;
  const lo = U32[0], hi = U32[1];
  const exp = (hi >>> 20) & 0x7ff;
  let m = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo);
  let e;
  if (exp === 0) e = -1074;
  else { m |= 1n << 52n; e = exp - 1075; }
  return { m, e };
}
const P10 = [1n];
function pow10(k) { while (P10.length <= k) P10.push(P10[P10.length - 1] * 10n); return P10[k]; }
// arrondi au plus proche, égalité → pair, de num/den
function roundDiv(num, den) {
  const q = num / den, r = num - q * den;
  const r2 = r * 2n;
  if (r2 > den || (r2 === den && (q & 1n) === 1n)) return q + 1n;
  return q;
}
// valeur x (>0) * 10^p arrondie à l'entier
function scaled(x, p) {
  const { m, e } = decompose(x);
  let num = m, den = 1n;
  if (e >= 0) num <<= BigInt(e); else den <<= BigInt(-e);
  if (p >= 0) num *= pow10(p); else den *= pow10(-p);
  return roundDiv(num, den);
}
function fixedDigits(x, prec) {
  // renvoie la chaîne décimale de |x| avec prec décimales
  const N = scaled(x, prec);
  let s = N.toString();
  if (prec > 0) {
    if (s.length <= prec) s = '0'.repeat(prec - s.length + 1) + s;
    s = s.slice(0, s.length - prec) + '.' + s.slice(s.length - prec);
  }
  return s;
}
function expDigits(x, prec) {
  // renvoie {digits (prec+1 chiffres), exp}
  if (x === 0) return { digits: '0'.repeat(prec + 1), exp: 0 };
  let k = Math.floor(Math.log10(x));
  let N = scaled(x, prec - k);
  if (N >= pow10(prec + 1)) { k++; N = scaled(x, prec - k); }
  else if (N < pow10(prec)) { k--; N = scaled(x, prec - k); }
  if (N >= pow10(prec + 1)) { k++; N = scaled(x, prec - k); }
  return { digits: N.toString(), exp: k };
}
function expStr(digits, exp, prec, alt, upper) {
  let s = digits[0];
  if (prec > 0 || alt) s += '.';
  s += digits.slice(1);
  const ae = Math.abs(exp);
  s += (upper ? 'E' : 'e') + (exp < 0 ? '-' : '+') + (ae < 10 ? '0' : '') + ae;
  return s;
}
// formate un double pour %f %e %g %a (sans signe, sans largeur)
function formatFloatBody(x, conv, prec, alt) {
  const upper = conv === 'F' || conv === 'E' || conv === 'G' || conv === 'A';
  if (!isFinite(x)) return isNaN(x) ? (upper ? 'NAN' : 'nan') : (upper ? 'INF' : 'inf');
  x = Math.abs(x);
  const c = conv.toLowerCase();
  if (c === 'f') {
    const p = prec == null ? 6 : prec;
    let s = x === 0 ? (p > 0 ? '0.' + '0'.repeat(p) : '0') : fixedDigits(x, p);
    if (alt && p === 0) s += '.';
    return s;
  }
  if (c === 'e') {
    const p = prec == null ? 6 : prec;
    const r = expDigits(x, p);
    return expStr(r.digits, r.exp, p, alt, upper);
  }
  if (c === 'g') {
    let P = prec == null ? 6 : prec;
    if (P === 0) P = 1;
    const r = expDigits(x, P - 1);
    const X = x === 0 ? 0 : r.exp;
    let s;
    if (P > X && X >= -4) s = x === 0 ? (P - 1 > 0 ? '0.' + '0'.repeat(P - 1) : '0') : fixedDigits(x, P - 1 - X);
    else s = expStr(r.digits, r.exp, P - 1, true, upper);
    if (!alt) {
      // retirer les zéros inutiles
      const ei = s.search(/[eE]/);
      let mant = ei >= 0 ? s.slice(0, ei) : s;
      const ex = ei >= 0 ? s.slice(ei) : '';
      if (mant.includes('.')) mant = mant.replace(/0+$/, '').replace(/\.$/, '');
      s = mant + ex;
    } else if (!s.includes('.')) {
      const ei = s.search(/[eE]/);
      s = ei >= 0 ? s.slice(0, ei) + '.' + s.slice(ei) : s + '.';
    }
    return s;
  }
  if (c === 'a') {
    if (x === 0) return upper ? '0X0P+0' : '0x0p+0';
    let { m, e } = decompose(x);
    // normaliser 1.xxx
    while (m < (1n << 52n)) { m <<= 1n; e--; }
    let frac = (m & ((1n << 52n) - 1n)).toString(16).padStart(13, '0');
    const ex = e + 52;
    if (prec == null) frac = frac.replace(/0+$/, '');
    else frac = frac.slice(0, prec).padEnd(prec, '0');
    const s = '0x1' + (frac || alt ? '.' + frac : '') + 'p' + (ex < 0 ? '-' : '+') + Math.abs(ex);
    return upper ? s.toUpperCase() : s;
  }
  return String(x);
}
CC.formatFloatBody = formatFloatBody;

/* ---------- printf à l'exécution ---------- */
// va : objet avec nextInt(size, signed) → BigInt|number, nextDouble() → number, nextPtr() → {a, o}
// rt : runtime pour lire les chaînes (%s) et écrire (%n)
CC.formatPrintf = function (fmtBytes, va, rt) {
  const out = [];
  const push = (s) => { for (const b of (typeof s === 'string' ? CC.strBytes(s) : s)) out.push(b); };
  const items = parseFormat(fmtBytes, 'printf');
  for (const it of items) {
    if (it.lit) { for (const b of it.lit) out.push(b); continue; }
    const d = it.dir;
    if (d.trailing) { push(d.text); continue; }
    let width = d.width, prec = d.prec, flags = d.flags;
    if (width === '*') { width = Number(va.nextInt(4, true)); if (width < 0) { flags += '-'; width = -width; } }
    if (prec === '*') { prec = Number(va.nextInt(4, true)); if (prec < 0) prec = null; }
    const left = flags.includes('-'), zero = flags.includes('0') && !left, plus = flags.includes('+'), space = flags.includes(' '), alt = flags.includes('#');
    const pad = (body, sign, prefix, numeric) => {
      let s = sign + prefix + body;
      const w = width || 0;
      if (s.length >= w) return s;
      if (left) return s + ' '.repeat(w - s.length);
      if (zero && numeric) return sign + prefix + '0'.repeat(w - s.length) + body;
      return ' '.repeat(w - s.length) + s;
    };
    const c = d.conv;
    switch (c) {
      case 'd': case 'i': case 'u': case 'x': case 'X': case 'o': {
        const signed = c === 'd' || c === 'i';
        const size = { hh: 1, h: 2, '': 4, l: va.M.long, ll: 8, L: 8, z: va.M.ptr, j: 8, t: va.M.ptr }[d.len] || 4;
        let v = CC.big(va.nextInt(size, signed));
        const bits = BigInt(size * 8);
        v = signed ? BigInt.asIntN(Number(bits), v) : BigInt.asUintN(Number(bits), v);
        const neg = v < 0n;
        const av = neg ? -v : v;
        let body = c === 'x' ? av.toString(16) : c === 'X' ? av.toString(16).toUpperCase() : c === 'o' ? av.toString(8) : av.toString(10);
        if (prec != null) { if (prec === 0 && av === 0n) body = ''; else if (body.length < prec) body = '0'.repeat(prec - body.length) + body; }
        if (c === 'o' && alt && body[0] !== '0') body = '0' + body;
        const sign = neg ? '-' : signed && plus ? '+' : signed && space ? ' ' : '';
        const prefix = alt && av !== 0n && (c === 'x' || c === 'X') ? (c === 'x' ? '0x' : '0X') : '';
        push(pad(body, sign, prefix, prec == null));
        break;
      }
      case 'c': {
        const v = Number(va.nextInt(4, true)) & 255;
        const w = width || 0;
        if (left) { out.push(v); push(' '.repeat(Math.max(0, w - 1))); }
        else { push(' '.repeat(Math.max(0, w - 1))); out.push(v); }
        break;
      }
      case 's': {
        const p = va.nextPtr();
        let bytes;
        if (!p || p.a === 0) bytes = prec == null || prec >= 6 ? CC.strBytes('(null)') : [];
        else bytes = rt.readCString(p, prec == null ? -1 : prec, '%s');
        const w = width || 0;
        if (bytes.length < w && !left) push(' '.repeat(w - bytes.length));
        push(bytes);
        if (bytes.length < w && left) push(' '.repeat(w - bytes.length));
        break;
      }
      case 'p': {
        const p = va.nextPtr();
        const a = p ? p.a : 0;
        if (!a) push(pad('(nil)', '', '', false));
        else push(pad((a < 0 ? BigInt.asUintN(64, BigInt(a)) : a).toString(16), plus ? '+' : space ? ' ' : '', '0x', true));
        break;
      }
      case 'f': case 'F': case 'e': case 'E': case 'g': case 'G': case 'a': case 'A': {
        const x = va.nextDouble(d.len === 'L');
        const neg = x < 0 || Object.is(x, -0) || (isNaN(x) && va.lastNegNaN);
        const body = formatFloatBody(x, c, prec, alt);
        const sign = neg ? '-' : plus ? '+' : space ? ' ' : '';
        push(pad(body, sign, '', isFinite(x)));
        break;
      }
      case 'n': {
        const p = va.nextPtr();
        rt.storeInt(p, out.length, { hh: 1, h: 2, '': 4, l: va.M.long, ll: 8 }[d.len] || 4, '%n');
        break;
      }
      default:
        push(d.text);
    }
  }
  return out;
};
CC.strBytes = (s) => { const out = []; for (const ch of s) { const cp = ch.codePointAt(0); for (const b of CC.utf8(cp)) out.push(b); } return out; };

})(typeof globalThis !== 'undefined' ? globalThis : this);
