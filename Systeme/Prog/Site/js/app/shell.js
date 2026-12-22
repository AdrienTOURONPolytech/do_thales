/* Révisions Prog Système : terminal simulé (bash + gcc + programmes C exécutés par le simulateur). */
(function (G) {
'use strict';
const UI = G.UI, CC = G.CC;
const h = UI.h;

const HELP = `Commandes disponibles dans ce terminal simulé :
  gcc fichier.c [-o nom] [-Wall] [-Wextra] [-lm] [-m32]   compiler
  ./nom [arguments] [< entree.txt] [> sortie.txt]        exécuter
  echo $?        code de retour de la dernière commande
  gcc -c fichier.c   (compiler sans édition de liens : fichier.o)     gcc -E fichier.c   (préprocesseur seul)
  gcc -DNOM=valeur   (définir une macro)      make [cible]   (Makefile)      touch f
  ls, cat f, rm [-f] f, clear, pwd, valgrind [--leak-check=full] ./nom, help
Tab : complète une commande, un nom de fichier, une option ou une cible du Makefile
      (Tab deux fois : liste des possibilités)     ↑ ↓ : commandes précédentes     Ctrl+L : effacer l'écran
Pendant qu'un programme attend une saisie : tape ta ligne puis Entrée.
Ctrl+D : fin de l'entrée (EOF)     Ctrl+C : arrêter le programme`;

// complétion avec Tab : commandes connues du terminal, et options proposées pour certaines commandes
const COMMANDS = ['aide', 'cat', 'cc', 'clear', 'echo', 'gcc', 'help', 'ls', 'make', 'man', 'pwd', 'rm', 'touch', 'valgrind'];
const GCC_OPTS = ['-Wall', '-Wextra', '-Werror', '-Wvla', '-o', '-c', '-E', '-g', '-lm', '-m32', '-std=c99', '-std=c11', '-pedantic', '-D', '-O2'];
const OPTIONS = {
  gcc: GCC_OPTS, cc: GCC_OPTS,
  valgrind: ['--leak-check=full', '--show-leak-kinds=all', '--track-origins=yes', '--error-exitcode=', '-s', '-q'],
  make: ['-n', '-f', '-B'],
  rm: ['-f'],
};
// protège les caractères spéciaux d'un nom inséré par la complétion (comme bash : mon\ fichier.c)
const shEscape = (s) => s.replace(/([\s\\'"<>&*?;|$])/g, '\\$1');
const commonPrefix = (list) => list.reduce((p, s) => { let i = 0; while (i < p.length && i < s.length && p[i] === s[i]) i++; return p.slice(0, i); });

// découpe une ligne de commande en mots (guillemets, \) ; un mot non protégé contenant * ou ?
// est remplacé par les noms de fichiers correspondants, comme le fait bash
function splitArgs(line, names) {
  const out = [];
  let cur = '', q = null, has = false;
  const push = () => {
    if (!has && names && /[*?]/.test(cur)) {
      const re = new RegExp('^' + cur.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
      const m = names.filter((n) => re.test(n)).sort();
      if (m.length) { out.push(...m); return; }
    }
    out.push(cur);
  };
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === q) q = null; else if (c === '\\' && q === '"' && i + 1 < line.length) cur += line[++i]; else cur += c; continue; }
    if (c === '"' || c === "'") { q = c; has = true; continue; }
    if (c === '\\' && i + 1 < line.length) { cur += line[++i]; has = true; continue; }
    if (/\s/.test(c)) { if (cur || has) { push(); cur = ''; has = false; } continue; }
    if ((c === '<' || c === '>') && !cur) { out.push(c); continue; }
    cur += c;
  }
  if (cur || has) push();
  return out;
}
UI.splitArgs = splitArgs;
// horloge des fichiers (date de modification), pour make
let fsClock = 1;
UI.fsTick = () => ++fsClock;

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
    // Tab reste dans le terminal (Maj+Tab permet toujours d'en sortir au clavier)
    const tab = e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey;
    if (!tab) this.tabArmed = null;
    if (this.prog) {
      // un programme lit l'entrée : Tab tape une vraie tabulation, comme dans un vrai terminal
      if (tab) { e.preventDefault(); this.insertText('\t'); return; }
      if (e.key === 'Enter') { e.preventDefault(); const v = this.input.value; this.input.value = ''; this.feed(v + '\n'); return; }
      // Ctrl+D : comme un vrai terminal, envoie d'abord ce qui est tapé sur la ligne (sans saut de ligne) ; sur une ligne vide, c'est la fin de l'entrée
      if (e.key === 'd' && e.ctrlKey) { e.preventDefault(); const v = this.input.value; this.input.value = ''; this.feed(v ? v : null); return; }
      if (e.key === 'c' && e.ctrlKey) { e.preventDefault(); this.interrupt(); return; }
      return;
    }
    if (tab) { e.preventDefault(); this.complete(); return; }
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
  // remplace la sélection de la ligne de saisie par du texte, curseur placé juste après
  insertText(t, from, to) {
    const inp = this.input, v = inp.value;
    const a = from != null ? from : (inp.selectionStart == null ? v.length : inp.selectionStart);
    const b = to != null ? to : (inp.selectionEnd == null ? a : inp.selectionEnd);
    inp.value = v.slice(0, a) + t + v.slice(b);
    const p = a + t.length;
    try { inp.setSelectionRange(p, p); } catch (err) { /* champ pas encore affiché */ }
  }
  // cibles du Makefile du dossier, pour compléter « make cl » en « make clean »
  makeTargets() {
    const mf = ['GNUmakefile', 'makefile', 'Makefile'].find((n) => this.fs.has(n));
    const f = mf && this.fs.get(mf);
    if (!f || typeof f.text !== 'string') return [];
    try {
      const mk = new UI.Make(this, mf, f.text);
      return [...mk.rules.keys()].filter((t) => !t.startsWith('.'));
    } catch (err) {
      // Makefile incorrect (par exemple des espaces au lieu d'une tabulation) : on lit au moins les noms des règles
      const out = [];
      for (const line of f.text.split('\n')) {
        const m = /^([^\s:#=][^:#=]*?)\s*::?(?!=)/.exec(line);
        if (m) out.push(...m[1].split(/\s+/).filter((t) => t && !t.startsWith('.') && !/[%$]/.test(t)));
      }
      return out;
    }
  }
  // Tab : complète le mot à gauche du curseur, comme bash. Un seul choix : il est écrit en entier ;
  // plusieurs : leur début commun est écrit, et un 2e Tab de suite affiche la liste des possibilités.
  complete() {
    const inp = this.input, v = inp.value;
    const cur = inp.selectionStart == null ? v.length : inp.selectionStart;
    const before = v.slice(0, cur), after = v.slice(cur);
    let ws = before.search(/\S*$/);
    let word = before.slice(ws);
    const redir = /^[<>]+/.exec(word); // redirection collée au nom : <entree.txt
    if (redir) { ws += redir[0].length; word = word.slice(redir[0].length); }
    const prev = before.slice(0, ws).split('&&').pop().trim().split(/\s+/).filter(Boolean);
    const cmd = redir && !prev.length ? 'redir' : prev[0];
    const typed = word.replace(/\\(.)/g, '$1');
    const files = [...this.fs.keys()];
    const exes = files.filter((n) => this.fs.get(n).exe);
    let cands;
    if (!cmd) cands = typed.includes('/') ? (typed.startsWith('./') ? exes.map((n) => './' + n) : []) : COMMANDS;
    else if (typed.startsWith('-') && OPTIONS[cmd]) cands = OPTIONS[cmd];
    else if (cmd === 'make' && prev[prev.length - 1] !== '-f' && !typed.includes('/')) cands = this.makeTargets();
    else if (typed.startsWith('./')) cands = (cmd === 'valgrind' ? exes : files).map((n) => './' + n);
    else cands = files;
    const found = [...new Set(cands.filter((c) => c.startsWith(typed)))].sort();
    if (!found.length) { this.tabArmed = null; return; }
    if (found.length === 1) {
      const one = found[0];
      const space = one.endsWith('=') || after.startsWith(' ') ? '' : ' ';
      this.insertText(shEscape(one) + space, ws, cur);
      this.tabArmed = null;
      return;
    }
    const common = commonPrefix(found);
    if (common.length > typed.length) {
      // début commun écrit ; il reste plusieurs choix : le Tab suivant les affichera
      this.insertText(shEscape(common), ws, cur);
      this.tabArmed = inp.value + '\u0000' + inp.selectionStart;
      return;
    }
    // rien de plus à compléter : au 2e Tab, bash affiche les possibilités sous la ligne
    const key = v + '\u0000' + cur;
    if (this.tabArmed !== key) { this.tabArmed = key; return; }
    this.echoCmd(v);
    this.print(found.map((c) => c.replace(/^\.\//, '')).join('  '));
    this.scroll();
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
  // exécute une ligne sans l'afficher (commandes lancées par make) ; renvoie le code de retour
  runLine(cmd) {
    let st = 0;
    for (const p of cmd.split(/\s*&&\s*/)) { st = this.run1(p.trim()); if (st !== 0 || this.prog) break; }
    this.status = st;
    return st;
  }
  run1(cmd, typed) {
    if (!cmd) return 0;
    const args = splitArgs(cmd, [...this.fs.keys()]);
    const name = args[0];
    let st = 0;
    this.emit({ type: 'cmd', name, args: args.slice(1), line: cmd });
    if (name === 'gcc' || name === 'cc') st = this.gcc(args.slice(1));
    else if (name === 'echo') { const t = args.slice(1).map((a) => (a === '$?' ? String(this.status) : a.replace(/\$\?/g, String(this.status)))).join(' '); this.print(t); this.emit({ type: 'echo', text: t }); st = 0; }
    else if (name === 'ls') {
      const want = args.slice(1).filter((a) => !a.startsWith('-'));
      const names = want.length ? want : [...this.fs.keys()].sort();
      const ok = names.filter((n) => this.fs.has(n));
      for (const n of names) if (!this.fs.has(n)) { this.print(`ls: impossible d'accéder à '${n}': Aucun fichier ou dossier de ce nom`, 'term-err'); st = 2; }
      if (ok.length || !want.length) this.print(ok.join('  '));
    }
    else if (name === 'pwd') { this.print('/home/etudiant/tp'); }
    else if (name === 'clear') { UI.clear(this.screen); }
    else if (name === 'help' || name === 'aide') { this.print(HELP, 'term-dim'); }
    else if (name === 'cat') {
      for (const f of args.slice(1)) {
        const x = this.fs.get(f);
        if (!x) { this.print(`cat: ${f}: Aucun fichier ou dossier de ce nom`, 'term-err'); st = 1; } else if (x.exe || x.obj) { this.print('(fichier binaire : illisible avec cat)', 'term-dim'); } else this.print(x.text);
      }
    } else if (name === 'rm') {
      // -f : pas d'erreur si le fichier n'existe pas
      const force = args.slice(1).some((a) => /^-[a-z]*f/.test(a));
      for (const f of args.slice(1)) {
        if (/^-/.test(f)) continue;
        if (!this.fs.delete(f) && !force) { this.print(`rm: impossible de supprimer '${f}': Aucun fichier ou dossier de ce nom`, 'term-err'); st = 1; }
      }
      if (this.o.onFsChange) this.o.onFsChange();
    } else if (name === 'touch') {
      // met à jour la date de modification (ou crée un fichier vide)
      for (const f of args.slice(1)) { const x = this.fs.get(f); this.put(f, x ? Object.assign({}, x) : { text: '' }); }
      if (args.length < 2) { this.print('touch: opérande de fichier manquant', 'term-err'); st = 1; }
    } else if (name === 'make') {
      st = UI.Make.run(this, args.slice(1));
    } else if (name === 'man') { this.print('La documentation (man) n\'est pas disponible dans ce terminal simulé : consulte les fiches du site, ou https://en.cppreference.com/w/c', 'term-dim'); }
    else if (name === 'valgrind') {
      const pa = UI.Valgrind.parseArgs(args.slice(1));
      if (pa.error) { this.print(pa.error, 'term-err'); st = 1; }
      else {
        const f = this.fs.get((pa.rest[0] || '').replace(/^\.\//, ''));
        if (f && f.exe) { pa.opts.noDebug = !f.debug; pa.opts.exePath = '/home/etudiant/tp/' + pa.rest[0].replace(/^\.\//, ''); }
        st = this.runProg(pa.rest, { valgrind: pa.opts });
      }
    }
    else if (name.startsWith('./') || name.startsWith('/')) st = this.runProg(args, {});
    else if (this.fs.has(name) && this.fs.get(name).exe) { this.print(`${name}: commande introuvable (pour lancer un programme du dossier courant, écris ./${name})`, 'term-err'); st = 127; }
    else { this.print(`${name}: commande introuvable`, 'term-err'); st = 127; }
    this.status = st;
    return st;
  }
  gcc(args) {
    const opts = { Wall: false, Wextra: false, lm: false, model: 'LP64', defines: [] };
    let out = null, mode = 'link';
    const inputs = [], libs = [];
    // l'éditeur de liens lit la ligne dans l'ordre : -lm ne sert qu'aux fichiers placés AVANT lui
    const lmPos = [], inPos = new Map();
    const lmFor = (f) => lmPos.some((k) => k > inPos.get(f));
    const fatal = (msg) => { this.print(msg, 'term-err'); return 1; };
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-o') { out = args[++i]; if (!out) return fatal('gcc: error: missing filename after ‘-o’'); }
      else if (/^-o./.test(a)) out = a.slice(2);
      else if (a === '-c') { if (mode !== 'E') mode = 'c'; }
      else if (a === '-E') mode = 'E';
      else if (a === '-D') { const d = args[++i]; if (!d) return fatal('gcc: error: macro name missing after ‘-D’\ngcc: fatal error: no input files\ncompilation terminated.'); opts.defines.push(d); }
      else if (/^-D./.test(a)) opts.defines.push(a.slice(2));
      else if (a === '-I' || a === '-L') i++;
      else if (/^-[IL]./.test(a)) { /* dossiers d'en-têtes / de bibliothèques : tout est dans le dossier courant ici */ }
      else if (a === '-l') { libs.push(args[++i] || ''); if (args[i] === 'm') lmPos.push(i); }
      else if (/^-l./.test(a)) { libs.push(a.slice(2)); if (a === '-lm') lmPos.push(i); }
      else if (a === '-Wall') opts.Wall = true;
      else if (a === '-Wextra') { opts.Wextra = true; }
      else if (a === '-Werror') opts.Werror = true;
      else if (a === '-Wvla') opts.Wvla = true;
      else if (a === '-m32') opts.model = 'ILP32';
      else if (/^-(std=|g$|g\d$|O\d?$|pedantic|W|fPIC$|v$)/.test(a)) { /* accepté, sans effet ici */ }
      else if (a.startsWith('-')) return fatal(`gcc: error: unrecognized command-line option ‘${a}’`);
      else { inputs.push(a); inPos.set(a, i); }
    }
    opts.lm = libs.includes('m');
    if (!inputs.length) return fatal('gcc: fatal error: no input files\ncompilation terminated.');
    // fichiers .h du dossier (pour #include "monfichier.h"), tels qu'ils sont maintenant
    const headers = {};
    for (const [n, x] of this.fs) if (/\.h$/.test(n) && !x.exe && !x.obj) headers[n] = x.text;
    const hdrFiles = () => Object.entries(headers).map(([name, src]) => ({ name, src }));
    const srcOf = (f) => {
      const x = this.fs.get(f);
      if (!x) { this.print(`cc1: fatal error: ${f}: No such file or directory\ncompilation terminated.`, 'term-err'); return null; }
      if (x.exe || x.obj) { this.print(`gcc: error: ${f}: le fichier n'est pas un fichier source C (binaire)`, 'term-err'); return null; }
      return x.text;
    };
    if (mode === 'E') {
      // préprocesseur seul : le résultat s'affiche (ou va dans le fichier -o)
      let st = 0;
      const all = [];
      for (const f of inputs.filter((x) => !/\.o$/.test(x))) {
        const src = srcOf(f);
        if (src == null) return 1;
        const r = CC.preprocess([{ name: f, src }].concat(hdrFiles().filter((h) => h.name !== f)), f, opts);
        if (!r.ok) { this.printDiag(r.text); st = 1; break; }
        all.push(...r.lines);
        this.emit({ type: 'gcc', ok: true, mode: 'E', build: { ok: true, diags: r.diags }, args, out, text: r.text });
      }
      if (st) { this.emit({ type: 'gcc', ok: false, mode: 'E', build: { ok: false, diags: [] }, args, out }); return st; }
      if (out) { this.put(out, { text: all.map((x) => x.s).join('\n') + '\n' }); return 0; }
      const box = h('div.term-out.term-pp');
      for (const l of all) box.appendChild(h('div' + (l.dim ? '.term-dim' : ''), l.s || ' '));
      this.screen.appendChild(box);
      return 0;
    }
    if (mode === 'c') {
      // compilation seule : un .o par fichier .c, sans édition de liens
      const cs = inputs.filter((f) => /\.c$/.test(f));
      if (out && inputs.length > 1) return fatal('gcc: fatal error: cannot specify ‘-o’ with ‘-c’, ‘-S’ or ‘-E’ with multiple files\ncompilation terminated.');
      for (const f of inputs) if (/\.o$/.test(f)) { this.print(`gcc: warning: ${f}: linker input file unused because linking not done`, 'term-warn'); }
      let st = 0;
      for (const f of cs) {
        const src = srcOf(f);
        if (src == null) { st = 1; continue; }
        let r;
        try { r = CC.compileOnly([{ name: f, src }].concat(hdrFiles().filter((h) => h.name !== f)), f, opts); } catch (e) {
          this.print('Le simulateur n\'a pas réussi à compiler ce programme (' + (e.message || e) + '). Ce n\'est pas ta faute : signale-le si possible.', 'term-err');
          console.error(e);
          return 1;
        }
        if (r.text) this.printDiag(r.text);
        const o = out || f.replace(/^.*\//, '').replace(/\.c$/, '.o');
        this.emit({ type: 'gcc', ok: r.ok, mode: 'c', build: r, args, out: o, file: f });
        if (!r.ok) { st = 1; continue; }
        // le .o garde une copie du code tel qu'il était au moment de la compilation
        this.put(o, { obj: true, unit: { name: f, src, headers: Object.assign({}, headers) }, model: opts.model });
      }
      return st;
    }
    // compilation + édition de liens
    const units = [];
    for (const f of inputs) {
      if (/\.h$/.test(f)) { if (!this.fs.has(f)) return fatal(`gcc: error: ${f}: No such file or directory`); continue; }
      if (/\.o$/.test(f)) {
        const x = this.fs.get(f);
        if (!x || !x.obj) {
          const lines = x ? `/usr/bin/ld: ${f}: file not recognized: file format not recognized` : `/usr/bin/ld: cannot find ${f}: No such file or directory`;
          this.print(lines + '\ncollect2: error: ld returned 1 exit status', 'term-err');
          this.emit({ type: 'gcc', ok: false, mode: 'link', build: { ok: false, diags: [] }, args, out: out || 'a.out' });
          return 1;
        }
        units.push({ name: x.unit.name, src: x.unit.src, headers: x.unit.headers, quiet: true, objName: f, lm: lmFor(f) });
        continue;
      }
      const x = this.fs.get(f);
      if (x && x.exe) return fatal(`/usr/bin/ld: ${f}: file format not recognized\ncollect2: error: ld returned 1 exit status`);
      if (x && !/\.c$/.test(f)) return fatal(`/usr/bin/ld:${f}: file format not recognized; treating as linker script\n/usr/bin/ld:${f}:1: syntax error\ncollect2: error: ld returned 1 exit status`);
      const src = srcOf(f);
      if (src == null) return 1;
      units.push({ name: f, src, lm: lmFor(f) });
    }
    if (!units.length) return fatal('gcc: fatal error: no input files\ncompilation terminated.');
    const files = units.concat(hdrFiles().filter((h) => !units.some((u) => u.name === h.name)));
    let b;
    try { b = CC.build(files, opts); } catch (e) {
      this.print('Le simulateur n\'a pas réussi à compiler ce programme (' + (e.message || e) + '). Ce n\'est pas ta faute : signale-le si possible.', 'term-err');
      console.error(e);
      return 1;
    }
    const badLib = libs.filter((l) => !['m', 'c'].includes(l));
    if (b.ok && badLib.length) {
      if (b.text) this.printDiag(b.text);
      this.printDiag(badLib.map((l) => `/usr/bin/ld: cannot find -l${l}: No such file or directory`).join('\n') + '\ncollect2: error: ld returned 1 exit status');
      this.emit({ type: 'gcc', ok: false, mode: 'link', build: Object.assign({}, b, { ok: false }), args, out: out || 'a.out' });
      return 1;
    }
    if (b.text) this.printDiag(b.text);
    out = out || 'a.out';
    this.emit({ type: 'gcc', ok: b.ok, mode: 'link', build: b, args, out });
    if (!b.ok) return 1;
    this.put(out, { exe: true, prog: b.prog, built: Date.now(), src: inputs.join(' '), debug: args.some((a) => /^-g/.test(a)) });
    return 0;
  }
  // écrit un fichier du dossier (avec sa date de modification, pour make)
  put(name, entry) {
    entry.mtime = UI.fsTick();
    this.fs.set(name, entry);
    if (this.o.onFsChange) this.o.onFsChange();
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
    if (!x) { this.print(mode.valgrind ? `valgrind: ${name}: No such file or directory` : `bash: ${name}: Aucun fichier ou dossier de ce nom`, 'term-err'); return 127; }
    if (!x.exe) { this.print(mode.valgrind ? `valgrind: ${name}: Permission denied` : `bash: ${name}: Permission non accordée`, 'term-err'); return 126; }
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
    this.prog = { x, name, args: pargs, stdin, closed, kbd: !inFile, outFile, seed: (Math.random() * 4294967296) >>> 0, el: h('div.term-out.term-prog'), mode };
    if (mode.valgrind) {
      this.prog.pid = '==' + (1000 + (this.prog.seed % 90000)) + '==';
      if (!mode.valgrind.quiet) this.print(this.vgText(UI.Valgrind.header(name + (pargs.length ? ' ' + pargs.join(' ') : ''))), 'term-vg');
    }
    this.screen.appendChild(this.prog.el);
    return this.step();
  }
  // (re)lance le programme avec toute l'entrée tapée jusqu'ici
  step() {
    const pr = this.prog;
    const files = [];
    for (const [n, f] of this.fs) if (!f.exe && !f.obj && typeof f.text === 'string') files.push({ name: n, data: f.text });
    let r;
    try {
      // pr.kbd : l'entrée vient du clavier, son écho reste affiché même après Ctrl+D
      r = CC.run(pr.x.prog, { valgrind: !!pr.mode.valgrind, stdin: pr.stdin, stdinClosed: pr.closed, args: pr.args, seed: pr.seed, progName: pr.name, files, tty: !pr.outFile, echoInput: pr.kbd, trace: !!this.o.trace, maxSteps: 3e6, maxMs: 4000 });
    } catch (e) {
      console.error(e);
      pr.el.textContent = 'Erreur interne du simulateur : ' + (e.message || e);
      this.prog = null; this.setMode();
      return 1;
    }
    pr.last = r;
    const text = pr.outFile ? r.stderr : r.terminal;
    UI.clear(pr.el);
    // sous valgrind, les erreurs s'affichent au moment où elles se produisent
    const errs = pr.mode.valgrind ? UI.Valgrind.errorBlocks(r, { prog: pr.x.prog, opts: pr.mode.valgrind }) : [];
    pr.errs = errs;
    let ei = 0;
    const flushErrs = (step) => {
      while (ei < errs.length && errs[ei].step <= step) { pr.el.appendChild(h('span.term-vg', this.vgText(errs[ei].lines.concat(['']), true))); ei++; }
    };
    // l'écho de la saisie apparaît dans une autre couleur
    for (const c of r.out) {
      if (errs.length) flushErrs(c.step);
      if (pr.outFile && c.fd === 1) continue;
      const s = CC.decodeUtf8(c.bytes);
      pr.el.appendChild(h('span' + (c.fd === 0 ? '.term-echo' : c.fd === 2 ? '.term-stderr' : ''), s));
    }
    if (errs.length && !r.needInput) flushErrs(Infinity);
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
      this.fs.set(pr.outFile, { text: r.stdout, mtime: UI.fsTick() });
      if (this.o.onFsChange) this.o.onFsChange();
    }
    if (r.files && r.filesChanged) {
      for (const [n, f] of r.files) { const old = this.fs.get(n), text = CC.decodeUtf8(f.data); if (!old || old.text !== text) this.fs.set(n, { text, mtime: UI.fsTick() }); }
      for (const n of [...this.fs.keys()]) { const x = this.fs.get(n); if (!x.exe && !x.obj && !r.files.has(n)) this.fs.delete(n); }
      if (this.o.onFsChange) this.o.onFsChange();
    }
    // texte non terminé par un saut de ligne : le prompt suit directement (comme dans un vrai terminal)
    const term = r.terminal;
    if (term && !term.endsWith('\n') && !r.shell) pr.el.classList.add('term-noeol');
    if (r.internal) this.print('Erreur interne du simulateur : ' + r.internal + ' (ce n\'est pas ta faute).', 'term-err');
    if (r.timeout) this.print(r.outputLimit ? '[Le programme affiche trop de texte : arrêté par le simulateur. Boucle infinie ?]' : '[Le programme tourne trop longtemps : arrêté par le simulateur. Boucle infinie ?]', 'term-err');
    let vgErrors = 0;
    if (pr.mode.valgrind && !r.timeout && !r.internal) vgErrors = this.valgrindReport(r, pr);
    if (r.shell) this.print(pr.mode.valgrind ? r.shell.replace(' (core dumped)', '') : r.shell, 'term-plain');
    this.status = r.timeout ? 130 : (r.exitCode == null ? 1 : r.exitCode);
    if (vgErrors && pr.mode.valgrind.errorExit != null && !r.signal) this.status = pr.mode.valgrind.errorExit;
    this.emit({ type: 'run', name: pr.name, result: r, stdin: pr.stdin, args: pr.args, valgrind: pr.mode.valgrind || null, vgErrors });
  }
  // lignes préfixées par ==PID== (comme valgrind sur la sortie d'erreur)
  vgText(lines, noEnd) {
    const pid = this.prog ? this.prog.pid : '==1==';
    return lines.map((l) => pid + ' ' + l).join('\n') + (noEnd ? '\n' : '');
  }
  // fin du programme sous valgrind : arrêt par un signal, puis bilan ; renvoie le nombre d'erreurs
  valgrindReport(r, pr) {
    const V = UI.Valgrind, o = pr.mode.valgrind;
    const pid = pr.pid || '==1==';
    const text = (lines) => lines.map((l) => pid + ' ' + l).join('\n');
    const errs = (pr.errs || V.errorBlocks(r, { prog: pr.x && pr.x.prog, opts: o })).slice();
    const term = V.termination(r, o);
    const out = [];
    if (term.err) { out.push(...term.err, ''); errs.push({ lines: term.err, count: 1 }); }
    out.push(...term.pre, ...term.lines);
    const sm = V.summary(r, { opts: o }, errs);
    if (!term.lines.length) out.push('');
    if (o.quiet) { if (out.length > 1) this.print(text(out), 'term-vg'); return sm.errors; }
    out.push(...sm.lines);
    this.print(text(out), 'term-vg');
    return sm.errors;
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
