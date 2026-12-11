/* Révisions C : terminal simulé (bash + gcc + programmes C exécutés par le simulateur). */
(function (G) {
'use strict';
const UI = G.UI, CC = G.CC;
const h = UI.h;

const HELP = `Commandes disponibles dans ce terminal simulé :
  gcc fichier.c [-o nom] [-Wall] [-Wextra] [-lm] [-m32]   compiler
  ./nom [arguments] [< entree.txt] [> sortie.txt]        exécuter
  echo $?        code de retour de la dernière commande
  ls, cat f, rm f, clear, pwd, valgrind ./nom, help
Pendant qu'un programme attend une saisie : tape ta ligne puis Entrée.
Ctrl+D : fin de l'entrée (EOF)     Ctrl+C : arrêter le programme`;

function splitArgs(line) {
  const out = [];
  let cur = '', q = null, has = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === q) q = null; else if (c === '\\' && q === '"' && i + 1 < line.length) cur += line[++i]; else cur += c; continue; }
    if (c === '"' || c === "'") { q = c; has = true; continue; }
    if (c === '\\' && i + 1 < line.length) { cur += line[++i]; has = true; continue; }
    if (/\s/.test(c)) { if (cur || has) { out.push(cur); cur = ''; has = false; } continue; }
    if ((c === '<' || c === '>') && !cur) { out.push(c); continue; }
    cur += c;
  }
  if (cur || has) out.push(cur);
  return out;
}

class Shell {
  // opts : {fs: Map(nom → {text}), cwd, user, onEvent(ev), trace, getSeed}
  constructor(opts) {
    this.o = opts || {};
    this.fs = this.o.fs || new Map();
    this.status = 0;
    this.history = [];
    this.hpos = 0;
    this.prog = null; // programme en cours (attend une saisie)
    this.prompt = (this.o.user || 'etudiant@polytech') + ':~/tp$ ';
    this.screen = h('div.term-screen');
    this.input = h('input.term-input', { type: 'text', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-label': 'Commande' });
    this.promptEl = h('span.term-prompt', this.prompt);
    this.line = h('div.term-line', this.promptEl, this.input);
    this.el = h('div.terminal', { onclick: (e) => { if (!window.getSelection().toString() && e.target !== this.input) this.input.focus({ preventScroll: true }); } }, this.screen, this.line);
    this.input.addEventListener('keydown', (e) => this.key(e));
    this.listeners = [];
    if (this.o.onEvent) this.listeners.push(this.o.onEvent);
  }
  on(fn) { this.listeners.push(fn); return () => { this.listeners = this.listeners.filter((f) => f !== fn); }; }
  emit(ev) { for (const f of this.listeners) { try { f(ev); } catch (e) { console.error(e); } } }
  print(text, cls) {
    const el = h('div.term-out' + (cls ? '.' + cls : ''), text);
    this.screen.appendChild(el);
    this.scroll();
    return el;
  }
  scroll() { this.el.scrollTop = this.el.scrollHeight; }
  echoCmd(cmd) { this.screen.appendChild(h('div.term-cmd', h('span.term-prompt', this.prompt), cmd)); }
  key(e) {
    if (this.prog) {
      if (e.key === 'Enter') { e.preventDefault(); const v = this.input.value; this.input.value = ''; this.feed(v + '\n'); return; }
      if (e.key === 'd' && e.ctrlKey) { e.preventDefault(); this.feed(null); return; }
      if (e.key === 'c' && e.ctrlKey) { e.preventDefault(); this.interrupt(); return; }
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const cmd = this.input.value;
      this.input.value = '';
      this.exec(cmd, true);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (this.hpos > 0) { this.hpos--; this.input.value = this.history[this.hpos] || ''; }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (this.hpos < this.history.length) { this.hpos++; this.input.value = this.history[this.hpos] || ''; }
    } else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); UI.clear(this.screen); } else if (e.key === 'c' && e.ctrlKey) { e.preventDefault(); this.echoCmd(this.input.value + '^C'); this.input.value = ''; }
  }
  // exécute une ligne de commande (affichée comme si on l'avait tapée)
  exec(cmd, typed) {
    this.echoCmd(cmd);
    if (cmd.trim()) { this.history.push(cmd); }
    this.hpos = this.history.length;
    const parts = cmd.split(/\s*&&\s*/);
    for (const p of parts) {
      const st = this.run1(p.trim(), typed);
      if (st !== 0 || this.prog) break;
    }
    this.scroll();
  }
  run1(cmd, typed) {
    if (!cmd) return 0;
    const args = splitArgs(cmd);
    const name = args[0];
    let st = 0;
    this.emit({ type: 'cmd', name, args: args.slice(1), line: cmd });
    if (name === 'gcc' || name === 'cc') st = this.gcc(args.slice(1));
    else if (name === 'echo') { const t = args.slice(1).map((a) => (a === '$?' ? String(this.status) : a.replace(/\$\?/g, String(this.status)))).join(' '); this.print(t); this.emit({ type: 'echo', text: t }); st = 0; }
    else if (name === 'ls') { const names = [...this.fs.keys()].sort(); this.print(names.length ? names.join('  ') : ''); st = 0; }
    else if (name === 'pwd') { this.print('/home/etudiant/tp'); }
    else if (name === 'clear') { UI.clear(this.screen); }
    else if (name === 'help' || name === 'aide') { this.print(HELP, 'term-dim'); }
    else if (name === 'cat') {
      for (const f of args.slice(1)) {
        const x = this.fs.get(f);
        if (!x) { this.print(`cat: ${f}: Aucun fichier ou dossier de ce nom`, 'term-err'); st = 1; } else if (x.exe) { this.print('(fichier binaire : illisible avec cat)', 'term-dim'); } else this.print(x.text);
      }
    } else if (name === 'rm') {
      for (const f of args.slice(1)) { if (!this.fs.delete(f)) { this.print(`rm: impossible de supprimer '${f}': Aucun fichier ou dossier de ce nom`, 'term-err'); st = 1; } }
      if (this.o.onFsChange) this.o.onFsChange();
    } else if (name === 'man') { this.print('La documentation (man) n\'est pas disponible dans ce terminal simulé : consulte les fiches du site, ou https://en.cppreference.com/w/c', 'term-dim'); }
    else if (name === 'valgrind') { st = this.runProg(args.slice(1), { valgrind: true }); }
    else if (name.startsWith('./') || name.startsWith('/')) st = this.runProg(args, {});
    else if (this.fs.has(name) && this.fs.get(name).exe) { this.print(`${name}: commande introuvable (pour lancer un programme du dossier courant, écris ./${name})`, 'term-err'); st = 127; }
    else { this.print(`${name}: commande introuvable`, 'term-err'); st = 127; }
    this.status = st;
    return st;
  }
  gcc(args) {
    const opts = { Wall: false, Wextra: false, lm: false, model: 'LP64' };
    let out = 'a.out';
    const files = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-o') { out = args[++i]; if (!out) { this.print('gcc: error: missing filename after ‘-o’', 'term-err'); return 1; } }
      else if (a === '-Wall') opts.Wall = true;
      else if (a === '-Wextra') { opts.Wextra = true; }
      else if (a === '-Werror') opts.Werror = true;
      else if (a === '-lm') opts.lm = true;
      else if (a === '-m32') opts.model = 'ILP32';
      else if (/^-(std=|g$|O\d?$|pedantic|W)/.test(a)) { /* accepté, sans effet ici */ }
      else if (a.startsWith('-')) { this.print(`gcc: error: unrecognized command-line option ‘${a}’`, 'term-err'); return 1; }
      else files.push(a);
    }
    if (!files.length) { this.print('gcc: fatal error: no input files\ncompilation terminated.', 'term-err'); return 1; }
    const src = [];
    for (const f of files) {
      const x = this.fs.get(f);
      if (!x) { this.print(`gcc: error: ${f}: No such file or directory\ngcc: fatal error: no input files\ncompilation terminated.`, 'term-err'); return 1; }
      if (x.exe) { this.print(`/usr/bin/ld: ${f}: file format not recognized\ncollect2: error: ld returned 1 exit status`, 'term-err'); return 1; }
      if (!/\.c$/.test(f)) { this.print(`/usr/bin/ld:${f}: file format not recognized; treating as linker script\n/usr/bin/ld:${f}:1: syntax error\ncollect2: error: ld returned 1 exit status`, 'term-err'); return 1; }
      src.push({ name: f, src: x.text });
    }
    // fichiers .h du dossier (pour #include "monfichier.h")
    for (const [n, x] of this.fs) if (/\.h$/.test(n)) src.push({ name: n, src: x.text });
    let b;
    try { b = CC.build(src, opts); } catch (e) {
      this.print('Le simulateur n\'a pas réussi à compiler ce programme (' + (e.message || e) + '). Ce n\'est pas ta faute : signale-le si possible.', 'term-err');
      console.error(e);
      return 1;
    }
    if (b.text) this.printDiag(b.text);
    this.emit({ type: 'gcc', ok: b.ok, build: b, args, out });
    if (!b.ok) return 1;
    this.fs.set(out, { exe: true, prog: b.prog, built: Date.now(), src: files.join(' ') });
    if (this.o.onFsChange) this.o.onFsChange();
    return 0;
  }
  printDiag(text) {
    const box = h('div.term-out.term-diag');
    for (const line of text.split('\n')) {
      let cls = '';
      if (/: error:|^collect2|undefined reference|multiple definition/.test(line)) cls = 'd-err';
      else if (/: warning:/.test(line)) cls = 'd-warn';
      else if (/: note:/.test(line)) cls = 'd-note';
      else if (/^\s+\d* \|/.test(line)) cls = 'd-src';
      box.appendChild(h('div' + (cls ? '.' + cls : ''), line || ' '));
    }
    this.screen.appendChild(box);
  }
  runProg(args, mode) {
    let name = args[0];
    if (!name) { this.print('valgrind: aucun programme indiqué', 'term-err'); return 1; }
    const file = name.replace(/^\.\//, '');
    const x = this.fs.get(file);
    if (!x) { this.print(`bash: ${name}: Aucun fichier ou dossier de ce nom`, 'term-err'); return 127; }
    if (!x.exe) { this.print(`bash: ${name}: Permission non accordée`, 'term-err'); return 126; }
    if (!name.startsWith('./')) name = './' + file;
    // redirections
    const pargs = [];
    let inFile = null, outFile = null;
    for (let i = 1; i < args.length; i++) {
      if (args[i] === '<') inFile = args[++i];
      else if (args[i] === '>') outFile = args[++i];
      else pargs.push(args[i]);
    }
    let stdin = '', closed = false;
    if (inFile) {
      const f = this.fs.get(inFile);
      if (!f || f.exe) { this.print(`bash: ${inFile}: Aucun fichier ou dossier de ce nom`, 'term-err'); return 1; }
      stdin = f.text; closed = true;
    }
    this.prog = { x, name, args: pargs, stdin, closed, outFile, seed: (Math.random() * 4294967296) >>> 0, el: h('div.term-out.term-prog'), mode };
    if (mode.valgrind) this.print(`==${1000 + (this.prog.seed % 9000)}== Memcheck, a memory error detector\n==${1000 + (this.prog.seed % 9000)}== Command: ${name}${pargs.length ? ' ' + pargs.join(' ') : ''}`, 'term-dim');
    this.screen.appendChild(this.prog.el);
    return this.step();
  }
  // (re)lance le programme avec toute l'entrée tapée jusqu'ici
  step() {
    const pr = this.prog;
    const files = [];
    for (const [n, f] of this.fs) if (!f.exe) files.push({ name: n, data: f.text });
    let r;
    try {
      r = CC.run(pr.x.prog, { stdin: pr.stdin, stdinClosed: pr.closed, args: pr.args, seed: pr.seed, progName: pr.name, files, tty: !pr.outFile, echoInput: !pr.closed, trace: !!this.o.trace, maxSteps: 3e6, maxMs: 4000 });
    } catch (e) {
      console.error(e);
      pr.el.textContent = 'Erreur interne du simulateur : ' + (e.message || e);
      this.prog = null; this.setMode();
      return 1;
    }
    pr.last = r;
    const text = pr.outFile ? r.stderr : r.terminal;
    UI.clear(pr.el);
    // l'écho de la saisie apparaît dans une autre couleur
    for (const c of r.out) {
      if (pr.outFile && c.fd === 1) continue;
      const s = CC.decodeUtf8(c.bytes);
      pr.el.appendChild(h('span' + (c.fd === 0 ? '.term-echo' : c.fd === 2 ? '.term-stderr' : ''), s));
    }
    void text;
    if (r.needInput) { this.setMode('input'); this.scroll(); return 0; }
    this.finish(r);
    return r.exitCode == null ? 1 : r.exitCode;
  }
  feed(line) {
    const pr = this.prog;
    if (!pr) return;
    if (line === null) pr.closed = true; else pr.stdin += line;
    this.step();
    this.scroll();
  }
  interrupt() {
    const pr = this.prog;
    if (!pr) return;
    pr.el.appendChild(h('span', '^C\n'));
    this.prog = null;
    this.status = 130;
    this.setMode();
    this.emit({ type: 'run', interrupted: true, name: pr.name });
  }
  finish(r) {
    const pr = this.prog;
    this.prog = null;
    this.setMode();
    if (pr.outFile) {
      this.fs.set(pr.outFile, { text: r.stdout });
      if (this.o.onFsChange) this.o.onFsChange();
    }
    if (r.files && r.filesChanged) {
      for (const [n, f] of r.files) this.fs.set(n, { text: CC.decodeUtf8(f.data) });
      for (const n of [...this.fs.keys()]) if (!this.fs.get(n).exe && !r.files.has(n)) this.fs.delete(n);
      if (this.o.onFsChange) this.o.onFsChange();
    }
    // texte non terminé par un saut de ligne : le prompt suit directement (comme dans un vrai terminal)
    const term = r.terminal;
    if (term && !term.endsWith('\n') && !r.shell) pr.el.classList.add('term-noeol');
    if (r.internal) this.print('Erreur interne du simulateur : ' + r.internal + ' (ce n\'est pas ta faute).', 'term-err');
    if (r.timeout) this.print(r.outputLimit ? '[Le programme affiche trop de texte : arrêté par le simulateur. Boucle infinie ?]' : '[Le programme tourne trop longtemps : arrêté par le simulateur. Boucle infinie ?]', 'term-err');
    if (r.shell) this.print(r.shell, 'term-plain');
    this.status = r.timeout ? 130 : (r.exitCode == null ? 1 : r.exitCode);
    if (pr.mode.valgrind) this.valgrindReport(r, pr);
    this.emit({ type: 'run', name: pr.name, result: r, stdin: pr.stdin, args: pr.args, valgrind: !!pr.mode.valgrind });
  }
  valgrindReport(r, pr) {
    const pid = '==' + (1000 + (pr.seed % 9000)) + '==';
    const lines = [pid];
    const ev = r.events.filter((e) => e.kind !== 'ub');
    for (const e of ev.slice(0, 10)) {
      const line = e.site && e.site.loc ? e.site.loc.line : '?';
      const what = { uninit: 'Conditional jump or move depends on uninitialised value(s)', oob: `Invalid ${e.write ? 'write' : 'read'} of size ${e.size || '?'}`, uaf: `Invalid ${e.write ? 'write' : 'read'} of size ${e.size || '?'}`, wild: `Invalid ${e.write ? 'write' : 'read'} of size ${e.size || '?'}`, scope: `Invalid ${e.write ? 'write' : 'read'} of size ${e.size || '?'}`, dangling: `Invalid ${e.write ? 'write' : 'read'} of size ${e.size || '?'}` }[e.kind] || e.kind;
      lines.push(`${pid} ${what}`, `${pid}    at 0x${(0x109000 + line * 16).toString(16).toUpperCase()}: ${e.stack && e.stack[0] ? e.stack[0].fn : '?'} (${(e.site && e.site.loc && e.site.loc.file) || 'main.c'}:${line})`);
      if (e.obj && e.obj.kind === 'heap') lines.push(`${pid}  Address 0x${e.addr.toString(16)} is ${e.addr - e.obj.base >= 0 ? (e.addr - e.obj.base) : 0} bytes ${e.addr >= e.obj.base + e.obj.size ? 'after' : 'inside'} a block of size ${e.obj.size} ${e.kind === 'uaf' ? 'free\'d' : 'alloc\'d'}`);
      lines.push(pid);
    }
    const lk = r.leaks || { blocks: [], inUse: 0, inUseBlocks: 0 };
    const st = r.stats || { allocs: 0, frees: 0, bytes: 0 };
    const user = lk.blocks;
    lines.push(`${pid} HEAP SUMMARY:`);
    lines.push(`${pid}     in use at exit: ${lk.inUse} bytes in ${lk.inUseBlocks} blocks`);
    lines.push(`${pid}   total heap usage: ${st.allocs} allocs, ${st.frees} frees, ${st.bytes} bytes allocated`);
    lines.push(pid);
    if (!user.length) lines.push(`${pid} All heap blocks were freed -- no leaks are possible`);
    else {
      const sum = (cat) => { const b = user.filter((x) => x.cat === cat); return `${b.reduce((s, x) => s + x.size, 0)} bytes in ${b.length} blocks`; };
      for (const b of user.filter((x) => x.cat === 'definite').slice(0, 5)) {
        lines.push(`${pid} ${b.size} bytes in 1 blocks are definitely lost`, `${pid}    at 0x4846828: ${b.how || 'malloc'} (in /usr/libexec/valgrind/vgpreload_memcheck-amd64-linux.so)`, `${pid}    by 0x10919E: ${b.allocStack && b.allocStack[0] ? b.allocStack[0].fn : 'main'} (${(b.allocSite && b.allocSite.loc && b.allocSite.loc.file) || 'main.c'}:${b.allocSite && b.allocSite.loc ? b.allocSite.loc.line : '?'})`, pid);
      }
      lines.push(`${pid} LEAK SUMMARY:`, `${pid}    definitely lost: ${sum('definite')}`, `${pid}    indirectly lost: ${sum('indirect')}`, `${pid}      possibly lost: ${sum('possible')}`, `${pid}    still reachable: ${sum('reachable')}`);
    }
    lines.push(pid, `${pid} ERROR SUMMARY: ${ev.length + user.filter((x) => x.cat === 'definite').length} errors from ${ev.length + user.filter((x) => x.cat === 'definite').length} contexts`);
    this.print(lines.join('\n'), 'term-dim');
  }
  setMode(m) {
    this.line.classList.toggle('term-input-mode', m === 'input');
    this.promptEl.textContent = m === 'input' ? '' : this.prompt;
    this.input.placeholder = m === 'input' ? 'Le programme attend une saisie : tape puis Entrée (Ctrl+D = fin)' : '';
    if (m === 'input') this.input.focus({ preventScroll: true });
  }
  lastResult() { return this.lastRun || null; }
}
UI.Shell = Shell;

})(typeof globalThis !== 'undefined' ? globalThis : this);
