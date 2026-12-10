/* Révisions C : terminal simulé (bash + gcc + programmes C exécutés par le simulateur). */
(function (G) {
'use strict';
const UI = G.UI, CC = G.CC;
const h = UI.h;

const HELP = `Commandes disponibles dans ce terminal simulé :
  gcc fichier.c [-o nom] [-Wall] [-Wextra] [-lm] [-m32]   compiler
  ./nom [arguments] [< entree.txt] [> sortie.txt]        exécuter
  echo $?        code de retour de la dernière commande
  gcc -c f.c (→ f.o), gcc f.o g.o -o prog, gcc -DNOM=valeur …
  make [cible]   (lit le fichier Makefile)
  ls, cat f, rm [-f] f, touch f, clear, pwd, valgrind ./nom, help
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
    const args = this.glob(splitArgs(cmd));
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
        if (!x) { this.print(`cat: ${f}: Aucun fichier ou dossier de ce nom`, 'term-err'); st = 1; } else if (x.exe || x.obj) { this.print('(fichier binaire : illisible avec cat)', 'term-dim'); } else this.print(x.text);
      }
    } else if (name === 'rm') {
      const force = args.slice(1).some((f) => /^-\w*f/.test(f));
      for (const f of args.slice(1)) {
        if (f.startsWith('-')) continue;
        if (!this.fs.delete(f) && !force) { this.print(`rm: impossible de supprimer '${f}': Aucun fichier ou dossier de ce nom`, 'term-err'); st = 1; }
      }
      if (this.o.onFsChange) this.o.onFsChange();
    } else if (name === 'touch') {
      for (const f of args.slice(1)) { const x = this.fs.get(f); if (x) x.mtime = UI.tick(); else this.fs.set(f, { text: '', mtime: UI.tick() }); }
      if (this.o.onFsChange) this.o.onFsChange();
    } else if (name === 'make') {
      st = this.make(args.slice(1));
    } else if (name === 'man') { this.print('La documentation (man) n\'est pas disponible dans ce terminal simulé : consulte les fiches du site, ou https://en.cppreference.com/w/c', 'term-dim'); }
    else if (name === 'valgrind') { st = this.runProg(args.slice(1), { valgrind: true }); }
    else if (name.startsWith('./') || name.startsWith('/')) st = this.runProg(args, {});
    else if (this.fs.has(name) && this.fs.get(name).exe) { this.print(`${name}: commande introuvable (pour lancer un programme du dossier courant, écris ./${name})`, 'term-err'); st = 127; }
    else { this.print(`${name}: commande introuvable`, 'term-err'); st = 127; }
    this.status = st;
    return st;
  }
  gcc(args) {
    const opts = { Wall: false, Wextra: false, lm: false, model: 'LP64', defines: [] };
    let out = null, compileOnly = false;
    const files = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-o') { out = args[++i]; if (!out) { this.print('gcc: error: missing filename after ‘-o’', 'term-err'); return 1; } }
      else if (a === '-c') compileOnly = true;
      else if (a === '-Wall') opts.Wall = true;
      else if (a === '-Wextra') { opts.Wextra = true; }
      else if (a === '-Werror') opts.Werror = true;
      else if (a === '-lm') opts.lm = true;
      else if (a === '-m32') opts.model = 'ILP32';
      else if (a === '-D') { const d = args[++i]; if (!d) { this.print('gcc: error: macro name missing after ‘-D’', 'term-err'); return 1; } opts.defines.push(d); }
      else if (a.startsWith('-D')) opts.defines.push(a.slice(2));
      else if (a === '-I' || a === '-L') i++;
      else if (/^-(std=|g$|O\d?$|pedantic|W|I|L)/.test(a)) { /* accepté, sans effet ici */ }
      else if (a.startsWith('-')) { this.print(`gcc: error: unrecognized command-line option ‘${a}’`, 'term-err'); return 1; }
      else files.push(a);
    }
    if (!files.length) { this.print('gcc: fatal error: no input files\ncompilation terminated.', 'term-err'); return 1; }
    const headers = () => { const hs = []; for (const [n, x] of this.fs) if (/\.h$/.test(n) && !x.exe) hs.push({ name: n, src: x.text }); return hs; };
    const cfiles = [], objs = [];
    for (const f of files) {
      const x = this.fs.get(f);
      if (!x) { this.print(`gcc: error: ${f}: No such file or directory\ngcc: fatal error: no input files\ncompilation terminated.`, 'term-err'); return 1; }
      if (x.obj) { objs.push({ name: f, x }); continue; }
      if (x.exe) { this.print(`/usr/bin/ld: ${f}: file format not recognized\ncollect2: error: ld returned 1 exit status`, 'term-err'); return 1; }
      if (/\.h$/.test(f)) continue;
      if (!/\.c$/.test(f)) { this.print(`/usr/bin/ld:${f}: file format not recognized; treating as linker script\n/usr/bin/ld:${f}:1: syntax error\ncollect2: error: ld returned 1 exit status`, 'term-err'); return 1; }
      cfiles.push({ name: f, src: x.text });
    }
    // gcc -c : un fichier objet par fichier .c (la compilation est refaite à l'édition de liens, avec les mêmes sources)
    if (compileOnly) {
      if (objs.length) this.print(`gcc: warning: ${objs[0].name}: linker input file unused because linking not done`, 'term-dim');
      if (out && cfiles.length > 1) { this.print('gcc: fatal error: cannot specify ‘-o’ with ‘-c’, ‘-S’ or ‘-E’ with multiple files\ncompilation terminated.', 'term-err'); return 1; }
      let st = 0;
      for (const c of cfiles) {
        let b;
        try { b = CC.build([c].concat(headers()), Object.assign({}, opts, { compileOnly: true })); } catch (e) { this.print('Le simulateur n\'a pas réussi à compiler ' + c.name + ' (' + (e.message || e) + ').', 'term-err'); return 1; }
        if (b.text) this.printDiag(b.text);
        this.emit({ type: 'gcc', ok: b.ok, build: b, args, out: null, compileOnly: true });
        if (!b.ok) { st = 1; continue; }
        const o = out || c.name.replace(/\.c$/, '.o');
        const hs = {};
        for (const hh of headers()) hs[hh.name] = hh.src;
        this.fs.set(o, { obj: true, unit: { name: c.name, src: c.src }, headers: hs, defines: opts.defines.slice(), mtime: UI.tick() });
      }
      if (this.o.onFsChange) this.o.onFsChange();
      return st;
    }
    out = out || 'a.out';
    const units = cfiles.slice();
    const hmap = {};
    for (const o of objs) {
      if (units.some((u) => u.name === o.x.unit.name)) { this.print(`/usr/bin/ld: ${o.name}: in function \`main':\n(.text+0x0): multiple definition of \`main'\ncollect2: error: ld returned 1 exit status`, 'term-err'); return 1; }
      units.push({ name: o.x.unit.name, src: o.x.unit.src, fromObj: o.name });
      Object.assign(hmap, o.x.headers);
      for (const d of o.x.defines) if (!opts.defines.includes(d)) opts.defines.push(d);
    }
    for (const hh of headers()) if (cfiles.length || !(hh.name in hmap)) hmap[hh.name] = hh.src;
    const src = units.map((u) => ({ name: u.name, src: u.src })).concat(Object.entries(hmap).map(([name, t]) => ({ name, src: t })));
    let b;
    try { b = CC.build(src, opts); } catch (e) {
      this.print('Le simulateur n\'a pas réussi à compiler ce programme (' + (e.message || e) + '). Ce n\'est pas ta faute : signale-le si possible.', 'term-err');
      console.error(e);
      return 1;
    }
    // les avertissements des fichiers .o ont déjà été affichés par gcc -c
    let text = b.text;
    if (objs.length && b.stage !== 'compile') {
      const fromObj = new Set(units.filter((u) => u.fromObj).map((u) => u.name));
      const shown = b.diags.filter((d) => !fromObj.has(d.file));
      text = (shown.length ? CC.formatDiags(shown, b.sources) : '');
      const objOf = {};
      for (const u of units) if (u.fromObj) objOf[u.name] = u.fromObj;
      const fixLines = (ls) => { const f = (ls[1] || '').split(':')[0]; return objOf[f] ? ls.map((l) => l.replace(/\/tmp\/cc\w+\.o/, objOf[f])) : ls; };
      if (!b.ok && b.linkErrors) text = (text ? text + '\n' : '') + b.linkErrors.map((e) => fixLines(e.lines).join('\n')).join('\n') + '\ncollect2: error: ld returned 1 exit status';
    }
    if (text) this.printDiag(text);
    this.emit({ type: 'gcc', ok: b.ok, build: b, args, out });
    if (!b.ok) return 1;
    this.fs.set(out, { exe: true, prog: b.prog, built: Date.now(), mtime: UI.tick(), src: files.join(' ') });
    if (this.o.onFsChange) this.o.onFsChange();
    return 0;
  }
  // jokers du shell : *.o, prog?.c (sans correspondance, le mot reste tel quel, comme bash)
  glob(args) {
    const out = [];
    for (const a of args) {
      if (/[*?]/.test(a) && !a.startsWith('-') && !/^["']/.test(a)) {
        const re = new RegExp('^' + a.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
        const m = [...this.fs.keys()].filter((n) => re.test(n)).sort();
        if (m.length) { out.push(...m); continue; }
      }
      out.push(a);
    }
    return out;
  }
  /* make : lit le Makefile (variables, règles, règles %.o: %.c, $@ $< $^, .PHONY),
     reconstruit les cibles plus anciennes que leurs dépendances, en affichant chaque commande */
  make(args) {
    const before = new Map([...this.fs].map(([n, x]) => [n, x.mtime]));
    const st = this.makeRun(args);
    const changed = [...this.fs.keys()].filter((n) => before.get(n) !== this.fs.get(n).mtime);
    const removed = [...before.keys()].filter((n) => !this.fs.has(n));
    this.emit({ type: 'make', args, status: st, changed, removed });
    return st;
  }
  makeRun(args) {
    const mfName = this.fs.has('Makefile') ? 'Makefile' : this.fs.has('makefile') ? 'makefile' : null;
    const goals = args.filter((a) => !a.startsWith('-') && !a.includes('='));
    const cliVars = args.filter((a) => /^\w+=/.test(a));
    if (!mfName) {
      if (!goals.length) { this.print('make: *** Pas de cible spécifiée et aucun makefile n\'a été trouvé. Arrêt.', 'term-err'); return 2; }
    }
    const vars = { CC: 'cc', RM: 'rm -f' };
    const rules = [];
    const phony = new Set();
    let cur = null, firstTarget = null;
    const expand = (str, auto) => {
      let guard = 0;
      let prev;
      do {
        prev = str;
        str = str.replace(/\$\(([^()]+)\)|\$\{([^{}]+)\}|\$([@<^])/g, (m, a, b, c) => {
          if (c) return auto ? (auto[c] || '') : m;
          return vars[a || b] !== undefined ? vars[a || b] : '';
        });
      } while (str !== prev && ++guard < 20);
      return str;
    };
    for (const cv of cliVars) { const k = cv.indexOf('='); vars[cv.slice(0, k)] = cv.slice(k + 1); }
    if (mfName) {
      const lines = this.fs.get(mfName).text.replace(/\\\n/g, ' ').split('\n');
      for (let i = 0; i < lines.length; i++) {
        const raw = lines[i];
        const ln = i + 1;
        if (/^\t/.test(raw)) {
          if (!cur) { if (raw.trim()) { this.print(`${mfName}:${ln}: *** commandes commencées avant la première cible. Arrêt.`, 'term-err'); return 2; } continue; }
          const c = raw.slice(1);
          if (c.trim() && !/^\s*#/.test(c)) cur.cmds.push(c);
          continue;
        }
        const line = raw.replace(/(^|[^\\])#.*$/, '$1');
        if (!line.trim()) continue;
        let m = /^\s*([A-Za-z_][\w]*)\s*(:=|\+=|\?=|=)\s*(.*)$/.exec(line);
        if (m && !/^[^=]*:[^=]*$/.test(line.split(m[2])[0])) {
          if (cliVars.some((cv) => cv.startsWith(m[1] + '='))) continue;
          const val = m[2] === ':=' ? expand(m[3].trim()) : m[3].trim();
          if (m[2] === '+=') vars[m[1]] = (vars[m[1]] ? vars[m[1]] + ' ' : '') + val;
          else if (m[2] === '?=') { if (vars[m[1]] === undefined) vars[m[1]] = val; } else vars[m[1]] = val;
          cur = null;
          continue;
        }
        m = /^([^:=]+):(?!=)(.*)$/.exec(line);
        if (m) {
          const targets = expand(m[1]).trim().split(/\s+/);
          const deps = expand(m[2]).trim().split(/\s+/).filter(Boolean);
          if (targets[0] === '.PHONY') { deps.forEach((d) => phony.add(d)); cur = null; continue; }
          cur = { targets, deps, cmds: [], line: ln, pattern: targets[0].includes('%') };
          rules.push(cur);
          if (!firstTarget && !cur.pattern && !targets[0].startsWith('.')) firstTarget = targets[0];
          continue;
        }
        if (/^ +\S/.test(raw) && cur) { const n = /^ */.exec(raw)[0].length; this.print(`${mfName}:${ln}: *** séparateur manquant${n === 8 ? ' (vouliez-vous dire TAB au lieu de 8 espaces ?)' : ''}. Arrêt.`, 'term-err'); this.print('(dans un Makefile, chaque ligne de commande d\'une règle doit commencer par une tabulation, pas par des espaces)', 'term-dim'); return 2; }
        this.print(`${mfName}:${ln}: *** séparateur manquant. Arrêt.`, 'term-err');
        return 2;
      }
    }
    const want = goals.length ? goals : firstTarget ? [firstTarget] : [];
    if (!want.length) { this.print('make: *** Pas de cible. Arrêt.', 'term-err'); return 2; }
    const mtime = (f) => { const x = this.fs.get(f); return x ? (x.mtime || 0) : null; };
    const findRule = (t) => {
      const explicit = rules.filter((r) => !r.pattern && r.targets.includes(t));
      if (explicit.length) {
        const withCmds = explicit.find((r) => r.cmds.length);
        const deps = [].concat(...explicit.map((r) => r.deps));
        if (withCmds || phony.has(t)) return { deps, cmds: withCmds ? withCmds.cmds : [], stem: '' };
        const pr = findPattern(t);
        if (pr) return { deps: pr.deps.concat(deps.filter((d) => !pr.deps.includes(d))), cmds: pr.cmds, stem: pr.stem };
        return { deps, cmds: [], stem: '' };
      }
      return findPattern(t);
    };
    const findPattern = (t) => {
      for (const r of rules.filter((x) => x.pattern)) {
        const [pre, post] = r.targets[0].split('%');
        if (t.startsWith(pre) && t.endsWith(post) && t.length >= pre.length + post.length) {
          const stem = t.slice(pre.length, t.length - post.length);
          const deps = r.deps.map((d) => d.replace('%', stem));
          if (deps.every((d) => this.fs.has(d) || rules.some((x) => !x.pattern && x.targets.includes(d)))) return { deps, cmds: r.cmds, stem };
        }
      }
      // règle implicite de make : x.o à partir de x.c
      if (/\.o$/.test(t) && this.fs.has(t.replace(/\.o$/, '.c'))) return { deps: [t.replace(/\.o$/, '.c')], cmds: ['$(CC) $(CFLAGS) -c -o $@ $<'], stem: t.slice(0, -2) };
      return null;
    };
    let didSomething = false;
    const visiting = new Set();
    const build = (t, top) => {
      if (visiting.has(t)) return 0;
      visiting.add(t);
      const r = findRule(t);
      if (!r) {
        if (this.fs.has(t)) return 0;
        this.print(`make: *** Pas de règle pour fabriquer la cible « ${t} »${top ? '' : ''}. Arrêt.`, 'term-err');
        return 2;
      }
      for (const d of r.deps) { const st = build(d, false); if (st) return st; }
      const tm = mtime(t);
      const need = phony.has(t) || tm === null || r.deps.some((d) => { const dm = mtime(d); return dm === null || dm > tm; });
      if (!need || !r.cmds.length) {
        if (top && !r.cmds.length && !phony.has(t) && tm !== null) this.print(`make: « ${t} » est à jour.`, 'term-dim');
        else if (top && !need) this.print(`make: « ${t} » est à jour.`, 'term-dim');
        else if (top && !r.cmds.length) this.print(`make: rien à faire pour « ${t} ».`, 'term-dim');
        return 0;
      }
      const auto = { '@': t, '<': r.deps[0] || '', '^': [...new Set(r.deps)].join(' ') };
      for (const c0 of r.cmds) {
        let c = expand(c0, auto).trim();
        let silent = false, ignore = false;
        while (/^[@-]/.test(c)) { if (c[0] === '@') silent = true; else ignore = true; c = c.slice(1).trim(); }
        if (!silent) this.print(c, 'term-make');
        didSomething = true;
        const parts = c.split(/\s*&&\s*/);
        let st = 0;
        for (const p of parts) { st = this.run1(p.trim(), false); if (st !== 0 || this.prog) break; }
        if (this.prog) return 0;
        if (st !== 0 && !ignore) { this.print(`make: *** [${mfName || 'Makefile'}:${(rules.find((x) => x.cmds.includes(c0)) || {}).line || '?'} : ${t}] Erreur ${st}`, 'term-err'); return 2; }
      }
      // une cible « .PHONY » ou qui ne crée pas de fichier reste à refaire
      return 0;
    };
    for (const g of want) {
      const st = build(g, true);
      if (st) return st;
      if (this.prog) return 0;
    }
    void didSomething;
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
    for (const [n, f] of this.fs) if (!f.exe && !f.obj) files.push({ name: n, data: f.text });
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
      this.fs.set(pr.outFile, { text: r.stdout, mtime: UI.tick() });
      if (this.o.onFsChange) this.o.onFsChange();
    }
    if (r.files && r.filesChanged) {
      for (const [n, f] of r.files) { const t = CC.decodeUtf8(f.data); const old = this.fs.get(n); if (!old || old.text !== t) this.fs.set(n, { text: t, mtime: UI.tick() }); }
      for (const n of [...this.fs.keys()]) if (!this.fs.get(n).exe && !this.fs.get(n).obj && !r.files.has(n)) this.fs.delete(n);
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
    this.emit({ type: 'run', name: pr.name, result: r, stdin: pr.stdin, args: pr.args });
  }
  valgrindReport(r, pr) {
    const pid = '==' + (1000 + (pr.seed % 9000)) + '==';
    const lines = [pid];
    const ev = r.events.filter((e) => e.kind !== 'ub');
    for (const e of ev.slice(0, 10)) {
      const line = e.site && e.site.loc ? e.site.loc.line : '?';
      const what = { uninit: 'Conditional jump or move depends on uninitialised value(s)', oob: `Invalid ${e.write ? 'write' : 'read'} of size ${e.size || '?'}`, uaf: `Invalid ${e.write ? 'write' : 'read'} of size ${e.size || '?'}`, wild: `Invalid ${e.write ? 'write' : 'read'} of size ${e.size || '?'}`, scope: `Invalid ${e.write ? 'write' : 'read'} of size ${e.size || '?'}`, dangling: `Invalid ${e.write ? 'write' : 'read'} of size ${e.size || '?'}` }[e.kind] || e.kind;
      lines.push(`${pid} ${what}`, `${pid}    at 0x${(0x109000 + line * 16).toString(16).toUpperCase()}: ${e.stack && e.stack[0] ? e.stack[0].fn : '?'} (main.c:${line})`);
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
        lines.push(`${pid} ${b.size} bytes in 1 blocks are definitely lost`, `${pid}    at 0x4846828: ${b.how || 'malloc'} (in /usr/libexec/valgrind/vgpreload_memcheck-amd64-linux.so)`, `${pid}    by 0x10919E: ${b.allocStack && b.allocStack[0] ? b.allocStack[0].fn : 'main'} (main.c:${b.allocSite && b.allocSite.loc ? b.allocSite.loc.line : '?'})`, pid);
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
