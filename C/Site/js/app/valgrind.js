/* valgrind (Memcheck) simulé : options de la ligne de commande, messages d'erreur
   au fil de l'exécution, bilan final (HEAP SUMMARY, LEAK SUMMARY, ERROR SUMMARY).
   Le texte imite celui de Valgrind 3.22 (Ubuntu 24.04), relevé sur de vrais programmes. */
(function (G) {
'use strict';
const UI = G.UI = G.UI || {};

const SO = '(in /usr/libexec/valgrind/vgpreload_memcheck-amd64-linux.so)';
const LIBFN = { malloc: '0x4846828', calloc: '0x484D953', realloc: '0x484DB80', free: '0x484988F' };
const FREED = 1;

const commas = (n) => Number(n).toLocaleString('en-US');
const hexa = (a) => '0x' + Number(a).toString(16);

function hash(s) { let x = 7; for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) >>> 0; return x; }
// adresse de code factice mais stable pour (fonction, ligne)
function codeAddr(fn, line) { return '0x' + (0x109169 + ((hash(fn || '?') + (line | 0) * 23) % 0x1c0)).toString(16).toUpperCase(); }

// options : renvoie {opts, rest} ou {error}
function parseArgs(args) {
  const o = { leakCheck: 'summary', kinds: new Set(['definite', 'possible']), origins: false, s: false, quiet: false };
  let i = 0;
  for (; i < args.length; i++) {
    const a = args[i];
    if (!a.startsWith('-')) break;
    let m;
    if ((m = /^--leak-check=(no|summary|yes|full)$/.exec(a))) o.leakCheck = m[1] === 'yes' ? 'full' : m[1];
    else if ((m = /^--show-leak-kinds=(.+)$/.exec(a))) {
      const v = m[1];
      if (v === 'all') o.kinds = new Set(['definite', 'indirect', 'possible', 'reachable']);
      else if (v === 'none') o.kinds = new Set();
      else {
        const parts = v.split(',');
        if (!parts.every((p) => ['definite', 'indirect', 'possible', 'reachable'].includes(p))) return { error: `valgrind: Unknown option: ${a}\nvalgrind: Use --help for more information or consult the user manual.` };
        o.kinds = new Set(parts);
      }
    } else if ((m = /^--track-origins=(yes|no)$/.exec(a))) o.origins = m[1] === 'yes';
    else if (a === '-s' || a === '--show-error-list=yes') o.s = true;
    else if (a === '-q' || a === '--quiet') o.quiet = true;
    else if (a === '-v' || a === '--verbose' || a === '--tool=memcheck' || /^--(error-exitcode|num-callers)=\d+$/.test(a) || /^--show-reachable=(yes|no)$/.test(a)) {
      if (a === '--show-reachable=yes') o.kinds = new Set(['definite', 'indirect', 'possible', 'reachable']);
      const ec = /^--error-exitcode=(\d+)$/.exec(a); if (ec) o.errorExit = +ec[1];
    } else return { error: `valgrind: Unknown option: ${a}\nvalgrind: Use --help for more information or consult the user manual.` };
  }
  if (i >= args.length) return { error: 'valgrind: no program specified\nvalgrind: Use --help for more information.' };
  return { opts: o, rest: args.slice(i) };
}

function header(cmd) {
  return ['Memcheck, a memory error detector', 'Copyright (C) 2002-2022, and GNU GPL\'d, by Julian Seward et al.',
    'Using Valgrind-3.22.0 and LibVEX; rerun with -h for copyright info', 'Command: ' + cmd, ''];
}

// options en cours (programme compilé sans -g : pas de numéros de ligne, comme le vrai valgrind)
let cur = {};
// cadres d'une pile du simulateur [{fn, line, file}] (le plus profond d'abord)
function frames(stack, firstAt) {
  const out = [];
  (stack || []).forEach((f, i) => out.push(`   ${i === 0 && firstAt ? 'at' : 'by'} ${codeAddr(f.fn, f.line)}: ${f.fn} ${cur.noDebug ? '(in ' + (cur.exePath || './prog') + ')' : '(' + (f.file || 'main.c') + ':' + f.line + ')'}`));
  return out;
}
function libFrame(name, at) { return `   ${at ? 'at' : 'by'} ${LIBFN[name] || LIBFN.malloc}: ${name} ${SO}`; }

// pile d'allocation d'un bloc (malloc/calloc/realloc + fonctions de la glibc éventuelles)
function allocFrames(how, stack) {
  const out = [];
  const fn = how === 'calloc' ? 'calloc' : how === 'realloc' ? 'realloc' : 'malloc';
  out.push(libFrame(fn, true));
  if (how === 'strdup' || how === 'strndup') out.push(`   by 0x491943E: ${how} (${how}.c:42)`);
  else if (how === 'getline') out.push('   by 0x48EBE64: getdelim (iogetdelim.c:65)');
  else if (how === 'fopen') out.push('   by 0x48EAF5E: __fopen_internal (iofopen.c:65)', '   by 0x48EAF5E: fopen@@GLIBC_2.2.5 (iofopen.c:86)');
  else if (how === 'buffer') out.push('   by 0x48EA294: _IO_file_doallocate (filedoalloc.c:101)', '   by 0x48FA5E3: _IO_doallocbuf (genops.c:347)');
  return out.concat(frames(stack, false));
}
function freeFrames(o) { return [libFrame(o.reallocated ? 'realloc' : 'free', true)].concat(frames(o.freeStack, false)); }

// description de l'adresse fautive par rapport à un bloc du tas
function heapAddr(e) {
  const o = e.obj, off = e.addr - o.base;
  if (o.st === FREED) {
    const where = off < 0 ? `${-off} bytes before` : off >= o.size ? `${off - o.size} bytes after` : `${off} bytes inside`;
    return [` Address ${hexa(e.addr)} is ${where} a block of size ${o.size} free'd`].concat(freeFrames(o), [' Block was alloc\'d at'], allocFrames(o.how, o.allocStack));
  }
  const where = off < 0 ? `${-off} bytes before` : off >= o.size ? `${off - o.size} bytes after` : `${off} bytes inside`;
  return [` Address ${hexa(e.addr)} is ${where} a block of size ${o.size} alloc'd`].concat(allocFrames(o.how, o.allocStack));
}

const PRINTF_INT = [
  ['Conditional jump or move depends on uninitialised value(s)', ['   at 0x48CF0CB: __printf_buffer (vfprintf-process-arg.c:58)', '   by 0x48D073A: __vfprintf_internal (vfprintf-internal.c:1544)', '   by 0x48C51B2: printf (printf.c:33)']],
  ['Use of uninitialised value of size 8', ['   at 0x48C40BB: _itoa_word (_itoa.c:183)', '   by 0x48CEC9B: __printf_buffer (vfprintf-process-arg.c:155)', '   by 0x48D073A: __vfprintf_internal (vfprintf-internal.c:1544)', '   by 0x48C51B2: printf (printf.c:33)']],
  ['Conditional jump or move depends on uninitialised value(s)', ['   at 0x48C40CC: _itoa_word (_itoa.c:183)', '   by 0x48CEC9B: __printf_buffer (vfprintf-process-arg.c:155)', '   by 0x48D073A: __vfprintf_internal (vfprintf-internal.c:1544)', '   by 0x48C51B2: printf (printf.c:33)']],
  ['Conditional jump or move depends on uninitialised value(s)', ['   at 0x48CED89: __printf_buffer (vfprintf-process-arg.c:186)', '   by 0x48D073A: __vfprintf_internal (vfprintf-internal.c:1544)', '   by 0x48C51B2: printf (printf.c:33)']]
];

function srcLine(prog, file, line) {
  const s = prog && prog.sources && prog.sources[file];
  return s == null ? '' : (s.split('\n')[line - 1] || '');
}
function fnLine(prog, name) {
  const r = prog && prog.funcs && prog.funcs.find((x) => x.name === name);
  return r && r.f ? (r.f.line || (r.f.loc && r.f.loc.line) || 1) : 1;
}

function origin(e, prog) {
  const o = e.obj;
  if (!o) return [];
  if (o.kind === 'heap') return [' Uninitialised value was created by a heap allocation'].concat(allocFrames(o.how, o.allocStack));
  if (o.kind === 'below-sp') return [' Uninitialised value was created by a stack allocation', ...frames([{ fn: o.fn, line: o.line, file: o.file }], true)];
  if (o.kind === 'stack') {
    const fn = o.fn || (e.stack && e.stack[0] && e.stack[0].fn) || 'main';
    const file = (e.stack && e.stack[0] && e.stack[0].file) || 'main.c';
    const ln = fnLine(prog, fn);
    return [' Uninitialised value was created by a stack allocation', ...frames([{ fn, line: ln, file }], true)];
  }
  return [];
}

// blocs d'erreur (une liste de « contextes », chacun = liste de lignes) pour un événement du simulateur
function eventBlocks(e, ctx) {
  const prog = ctx.prog, o = ctx.opts;
  cur = o || {};
  if (e.kind === 'ub' || e.kind === 'leak') return [];
  // pointeur vers une variable locale d'une fonction terminée : valgrind voit une valeur « non définie »
  if (e.kind === 'dangling' && e.obj && e.obj.kind === 'stack') e = Object.assign({}, e, { kind: 'uninit', obj: e.callSite ? { kind: 'below-sp', line: e.callSite.line, fn: e.callSite.fn, file: e.callSite.file } : null });
  if (e.kind === 'uninit') {
    const top = e.stack && e.stack[0];
    const viaLib = e.site && e.site.lib;
    const isPrintf = (viaLib && /printf/.test(viaLib)) || (top && /\bprintf\s*\(/.test(srcLine(prog, top.file, top.line)) && !/^\s*(if|while|for|switch)\b/.test(srcLine(prog, top.file, top.line)));
    const org = o.origins ? origin(e, prog) : [];
    if (isPrintf && !(viaLib && /printf/.test(viaLib) && e.size === 1)) {
      return PRINTF_INT.map(([t, fr]) => [t].concat(fr, frames(e.stack, false), org));
    }
    if (viaLib) {
      // lecture d'une chaîne non initialisée par la bibliothèque (strlen, printf %s…)
      const lib = viaLib === 'printf' ? ['   at 0x484F234: strlen ' + SO, '   by 0x48CF6FF: __printf_buffer (vfprintf-process-arg.c:435)', '   by 0x48D073A: __vfprintf_internal (vfprintf-internal.c:1544)', '   by 0x48C51B2: printf (printf.c:33)'] : [`   at 0x484F234: ${viaLib} ${SO}`];
      return [['Conditional jump or move depends on uninitialised value(s)'].concat(lib, frames(e.stack, false), org)];
    }
    return [['Conditional jump or move depends on uninitialised value(s)'].concat(frames(e.stack, true), org)];
  }
  if (e.kind === 'badfree') {
    const lines = ['Invalid free() / delete / delete[] / realloc()', libFrame(e.how === 'realloc' ? 'realloc' : 'free', true)].concat(frames(e.stack, false));
    const ob = e.obj;
    if (ob && ob.kind === 'heap') return [lines.concat(heapAddr(e))];
    if (ob && ob.kind === 'stack' && e.frameFn) return [lines.concat([` Address ${hexa(e.addr)} is on thread 1's stack`, ` in frame #${e.frameNo}, created by ${e.frameFn} (${cur.noDebug ? '???:' : (e.frameFile || 'main.c') + ':' + e.frameLine})`])];
    if (ob && ob.kind === 'global') return [lines.concat([` Address ${hexa(e.addr)} is ${e.addr - ob.base} bytes inside data symbol "${ob.name}"`])];
    return [lines.concat([` Address ${hexa(e.addr)} is not stack'd, malloc'd or (recently) free'd`])];
  }
  // accès invalides : valgrind ne voit que le tas (pas les tableaux sur la pile ni les globales)
  if (e.obj && e.obj.kind === 'heap') {
    return [[`Invalid ${e.write ? 'write' : 'read'} of size ${e.size || 1}`].concat(frames(e.stack, true), heapAddr(e))];
  }
  return [];
}

// bloc final quand le programme est tué par un signal
function termination(r, o) {
  cur = o || {};
  const t = r.trap || {}, info = t.info || {};
  const out = { err: null, pre: [], lines: [] };
  if (!r.signal) return out;
  const sig = r.signal.sig, num = r.signal.num;
  const st = info.stack || [];
  if (sig === 'SIGSEGV') {
    if (t.kind === 'stack') {
      out.pre.push('Stack overflow in thread #1: can\'t grow stack to 0x1ffe801000');
      out.lines.push('', 'Process terminating with default action of signal 11 (SIGSEGV)', ' Access not within mapped region at address 0x1FFE801EDC', 'Stack overflow in thread #1: can\'t grow stack to 0x1ffe801000');
      out.lines.push(...frames(st.slice(0, 1), true));
    } else if (info.why === 'ro' || info.why === 'text') {
      out.lines.push('', 'Process terminating with default action of signal 11 (SIGSEGV)', ` Bad permissions for mapped region at address ${hexa(info.addr || 0).toUpperCase().replace('0X', '0x')}`);
      out.lines.push(...frames(st, true));
      out.lines.push('');
      return out;
    } else {
      const a = info.addr || 0;
      if (info.n) out.err = [`Invalid ${info.write ? 'write' : 'read'} of size ${info.n}`, ...frames(st, true), ` Address ${hexa(a)} is not stack'd, malloc'd or (recently) free'd`];
      out.lines.push('', 'Process terminating with default action of signal 11 (SIGSEGV)', ` Access not within mapped region at address ${hexa(a).toUpperCase().replace('0X', '0x')}`);
      out.lines.push(...frames(st, true));
    }
    out.lines.push(' If you believe this happened as a result of a stack', ' overflow in your program\'s main thread (unlikely but', ' possible), you can try to increase the size of the', ' main thread stack using the --main-stacksize= flag.', ' The main thread stack size used in this run was 8388608.', '');
  } else if (sig === 'SIGFPE') {
    out.lines.push('', 'Process terminating with default action of signal 8 (SIGFPE)', ' Integer divide by zero at address 0x10092CC3A1', ...frames(st, true), '');
  } else {
    out.lines.push('', `Process terminating with default action of signal ${num} (${sig})`,
      '   at 0x4903BEC: __pthread_kill_implementation (pthread_kill.c:44)', '   by 0x4903BEC: __pthread_kill_internal (pthread_kill.c:78)',
      '   by 0x4903BEC: pthread_kill@@GLIBC_2.34 (pthread_kill.c:89)', '   by 0x48AA27D: raise (raise.c:26)', '   by 0x488D8FE: abort (abort.c:79)');
    if (info.why === 'assert') out.lines.push('   by 0x488D81A: __assert_fail_base.cold (assert.c:96)', '   by 0x48A0516: __assert_fail (assert.c:105)');
    else if (info.why === 'stack-smash') out.lines.push('   by 0x488E7B5: __libc_message_impl.cold (libc_fatal.c:132)', '   by 0x497BC18: __fortify_fail (fortify_fail.c:24)', '   by 0x497CEE3: __stack_chk_fail (stack_chk_fail.c:24)');
    out.lines.push(...frames(st, false), '');
  }
  return out;
}

// erreurs du programme (dans l'ordre), chacune avec le pas d'exécution où elle survient
function errorBlocks(r, ctx) {
  const res = [];
  // après une lecture invalide, valgrind considère la valeur lue comme définie (pas d'erreur en cascade)
  const bad = new Set((r.events || []).filter((e) => e.obj && e.obj.kind === 'heap' && e.kind !== 'uninit' && e.kind !== 'badfree').map((e) => e.step));
  for (const e of r.events || []) {
    if (e.kind === 'uninit' && bad.has(e.step)) continue;
    const bl = eventBlocks(e, ctx);
    for (const b of bl) res.push({ step: e.step, lines: b, count: e.count || 1, uninit: e.kind === 'uninit' || e.kind === 'dangling' });
  }
  return res;
}

function leakRecords(lk) {
  const groups = new Map();
  for (const b of lk.blocks) {
    const key = b.cat + '|' + (b.how === 'calloc' ? 'calloc' : b.how === 'realloc' ? 'realloc' : b.how || 'malloc') + '|' + (b.allocStack || []).map((f) => f.fn + ':' + f.line).join('/');
    let g = groups.get(key);
    if (!g) { g = { cat: b.cat, how: b.how, stack: b.allocStack, bytes: 0, n: 0, ind: 0 }; groups.set(key, g); }
    g.bytes += b.size; g.n++; g.ind += b.indirect || 0;
  }
  const order = { reachable: 0, possible: 1, indirect: 2, definite: 3 };
  return [...groups.values()].sort((x, y) => (x.bytes + x.ind) - (y.bytes + y.ind) || order[x.cat] - order[y.cat] || x.n - y.n);
}

const CATNAME = { definite: 'definitely lost', indirect: 'indirectly lost', possible: 'possibly lost', reachable: 'still reachable' };

// bilan final ; errs : blocs d'erreur déjà affichés
function summary(r, ctx, errs) {
  const o = ctx.opts;
  cur = o || {};
  const lk = r.leaks || { blocks: [], inUse: 0, inUseBlocks: 0 };
  const st = r.stats || { allocs: 0, frees: 0, bytes: 0 };
  const frees = st.frees + (r.libFreed || 0);
  const L = [];
  let nErr = errs.reduce((s, b) => s + b.count, 0), nCtx = errs.length;
  L.push('HEAP SUMMARY:', `    in use at exit: ${commas(lk.inUse)} bytes in ${commas(lk.inUseBlocks)} blocks`,
    `  total heap usage: ${commas(st.allocs)} allocs, ${commas(frees)} frees, ${commas(st.bytes)} bytes allocated`, '');
  if (!lk.blocks.length) {
    L.push('All heap blocks were freed -- no leaks are possible', '');
  } else if (o.leakCheck !== 'no') {
    if (o.leakCheck === 'full') {
      const recs = leakRecords(lk);
      recs.forEach((g, i) => {
        if (!o.kinds.has(g.cat)) return;
        const sz = g.cat === 'definite' && g.ind ? `${commas(g.bytes + g.ind)} (${commas(g.bytes)} direct, ${commas(g.ind)} indirect)` : commas(g.bytes);
        L.push(`${sz} bytes in ${commas(g.n)} blocks are ${CATNAME[g.cat]} in loss record ${i + 1} of ${recs.length}`, ...allocFrames(g.how, g.stack), '');
        if (g.cat === 'definite' || g.cat === 'possible') { nErr++; nCtx++; }
      });
    }
    const sum = (cat) => { const b = lk.blocks.filter((x) => x.cat === cat); return `${commas(b.reduce((s, x) => s + x.size, 0))} bytes in ${commas(b.length)} blocks`; };
    L.push('LEAK SUMMARY:', `   definitely lost: ${sum('definite')}`, `   indirectly lost: ${sum('indirect')}`, `     possibly lost: ${sum('possible')}`,
      `   still reachable: ${sum('reachable')}`, '        suppressed: 0 bytes in 0 blocks');
    if (o.leakCheck !== 'full') L.push('Rerun with --leak-check=full to see details of leaked memory');
    else {
      const hidden = ['reachable', 'indirect'].filter((c) => !o.kinds.has(c) && lk.blocks.some((b) => b.cat === c));
      if (hidden.includes('reachable')) L.push('Reachable blocks (those to which a pointer was found) are not shown.', 'To see them, rerun with: --leak-check=full --show-leak-kinds=all');
    }
    L.push('');
  }
  if (errs.some((b) => b.uninit) && !o.origins) L.push('Use --track-origins=yes to see where uninitialised values come from');
  if (!o.s) L.push('For lists of detected and suppressed errors, rerun with: -s');
  L.push(`ERROR SUMMARY: ${commas(nErr)} errors from ${commas(nCtx)} contexts (suppressed: 0 from 0)`);
  return { lines: L, errors: nErr };
}

// pour les tests d'exercices : rapport complet (sans en-tête) et verdict « aucune erreur, aucune fuite »
function testReport(r, prog) {
  const opts = { leakCheck: 'full', kinds: new Set(['definite', 'indirect', 'possible', 'reachable']), origins: false, s: true };
  const errs = errorBlocks(r, { prog, opts });
  const term = termination(r, opts);
  const L = [];
  for (const e of errs) L.push(...e.lines, '');
  if (term.err) { L.push(...term.err, ''); errs.push({ lines: term.err, count: 1 }); }
  L.push(...term.pre, ...term.lines);
  const sm = summary(r, { opts }, errs);
  L.push(...sm.lines);
  const lk = r.leaks || { inUseBlocks: 0 };
  return { ok: !errs.length && !lk.inUseBlocks && !r.signal, errors: errs.length, leaks: lk.inUseBlocks, text: L.map((l) => '==1== ' + l).join('\n') };
}

UI.Valgrind = { testReport, parseArgs, header, errorBlocks, termination, summary, leakRecords, commas };

})(typeof globalThis !== 'undefined' ? globalThis : this);
