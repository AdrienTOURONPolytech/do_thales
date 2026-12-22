/* Révisions Prog Système : un terminal (affichage et clavier) branché sur le petit bash du noyau simulé. */
(function (G) {
'use strict';
const UI = G.UI, CC = G.CC;
const h = UI.h;

const GCC_OPTS = ['-Wall', '-Wextra', '-o', '-pthread', '-lrt', '-lm', '-c', '-g', '-std=c99'];
const OPTIONS = { gcc: GCC_OPTS, ps: ['-ef', '-eo'], pstree: ['-p'], rm: ['-f'], ls: ['-l', '-a'], kill: ['-9', '-l', '-SIGKILL', '-SIGTERM', '-SIGINT', '-SIGSTOP', '-SIGCONT', '-SIGUSR1', '-SIGUSR2', '-SIGCHLD'] };
// protège les caractères spéciaux d'un nom inséré par la complétion (comme bash : mon\ fichier.c)
const shEscape = (s) => s.replace(/([\s\\'"<>&*?;|$])/g, '\\$1');
const commonPrefix = (list) => list.reduce((p, s) => { let i = 0; while (i < p.length && i < s.length && p[i] === s[i]) i++; return p.slice(0, i); });
const COLORS = { 31: 'd-err', 33: 'd-warn', 36: 'd-note' };

class Shell {
  // world : la machine ; o : {name, focus}
  constructor(world, o) {
    this.w = world; this.o = o || {};
    this.history = []; this.hpos = 0;
    this.busy = false; this.closed = false;
    this.cur = null; this.curCls = null; this.size = 0; this.buf = [];
    this.prompt = 'etudiant@polytech:~/tp$ ';
    this.screen = h('div.term-screen');
    this.input = h('input.term-input', { type: 'text', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-label': 'Commande' });
    this.promptEl = h('span.term-prompt', this.prompt);
    this.tail = h('span.term-tail');
    this.line = h('div.term-line', this.tail, this.promptEl, this.input);
    this.box = h('div.terminal', { onclick: (e) => { if (!window.getSelection().toString() && e.target !== this.input) this.input.focus({ preventScroll: true }); } }, this.screen, this.line);
    this.fgEl = h('span.tb-what');
    const key = (t, title, f) => h('button.tb-key', { title, onclick: () => { f(); this.input.focus({ preventScroll: true }); } }, t);
    this.skipBtn = h('button.tb-key.tb-skip', { title: 'Ne pas attendre : fait passer 10 secondes d\'un coup sur la machine simulée', onclick: () => { this.w.skip(10); this.input.focus({ preventScroll: true }); } }, 'Avancer de 10 s');
    this.bar = h('div.term-bar', this.fgEl, this.skipBtn,
      key('Ctrl+C', 'Interrompre (SIGINT)', () => this.ctrl('c')), key('Ctrl+Z', 'Mettre en pause (SIGTSTP)', () => this.ctrl('z')), key('Ctrl+D', 'Fin de la saisie', () => this.ctrl('d')));
    this.el = h('div.term-wrap', this.box, this.bar);
    this.input.addEventListener('keydown', (e) => this.key(e));
    this.t = world.terminal({
      out: (b, p, fd) => { this.buf.push([b, fd]); if (this.text !== undefined) this.text += CC.decodeUtf8(b); },
      ready: () => this.ready(), exit: () => { this.closed = true; this.mode(); this.print('exit\n[terminal fermé : clique sur + pour en ouvrir un autre]\n'); },
      clear: () => this.clear(), history: () => this.history
    });
    world.on((ev) => { if (ev.type === 'tick') { this.flush(); this.status(); } });
    this.mode();
  }
  /* ---------- affichage ---------- */
  clear() { this.flush(); UI.clear(this.screen); this.cur = null; this.size = 0; }
  print(text, cls) { this.put(text, cls || ''); this.scroll(); }
  put(text, cls) {
    if (!text) return;
    if (!this.cur || this.curCls !== cls) { this.cur = h('span.term-out' + (cls ? '.' + cls : '')); this.curCls = cls; this.screen.appendChild(this.cur); }
    this.cur.appendChild(document.createTextNode(text));
    this.size += text.length;
    this.nl = text.endsWith('\n');
    while (this.size > 60000 && this.screen.firstChild && this.screen.childNodes.length > 1) { this.size -= this.screen.firstChild.textContent.length; this.screen.removeChild(this.screen.firstChild); }
    if (this.size > 120000) { const t = this.cur.textContent.slice(-40000); this.cur.textContent = t; this.size = t.length; }
  }
  flush() {
    if (!this.buf.length) return;
    const l = this.buf; this.buf = [];
    // octets groupés par sortie (1 ou 2), pour ne pas couper un caractère accentué
    for (let i = 0; i < l.length;) {
      let j = i, b = []; while (j < l.length && l[j][1] === l[i][1]) b = b.concat(l[j++][0]);
      const s = CC.decodeUtf8(b).replace(/\u0000/g, '');
      const cls = l[i][1] === 2 && !/^\[\d+\]/.test(s) ? 'term-stderr' : '';
      const parts = s.split(/\u001b\[(\d*)m/);
      let col = null;
      parts.forEach((x, k) => { if (k % 2) col = COLORS[x] || null; else this.put(x, col || (parts.length > 1 ? '' : cls)); });
      i = j;
    }
    this.scroll();
  }
  scroll() { this.box.scrollTop = this.box.scrollHeight; }
  mode() {
    this.promptEl.style.display = this.busy || this.closed ? 'none' : '';
    this.input.disabled = this.closed;
    this.bar.classList.toggle('on', this.busy);
    this.status();
    this.scroll();
  }
  // programme(s) au premier plan : ce qu'ils sont en train de faire
  status() {
    if (!this.busy) { this.fgEl.textContent = ''; this.skipBtn.style.display = 'none'; return; }
    const l = this.w.k.userProcs().filter((p) => p.pgid === this.t.tty.fg && p.tty === this.t.tty);
    let s = '', sleep = false;
    if (l.length) {
      const p = l[0], w = UI.procDoing(this.w.k, p);
      s = `${p.comm} (PID ${p.pid}) : ${w}` + (l.length > 1 ? ` — et ${l.length - 1} autre${l.length > 2 ? 's' : ''} processus` : '');
    }
    for (const p of this.w.k.userProcs()) if ((p.threads || []).some((t) => t.state === 'block' && t.wait && t.wait.deadline != null && t.wait.deadline - this.w.k.clock > 2e6)) sleep = true;
    this.fgEl.textContent = s;
    this.skipBtn.style.display = sleep ? '' : 'none';
  }
  /* ---------- commandes ---------- */
  ready() {
    // bash attend de nouveau une commande
    if (!this.busy) return;
    this.busy = false;
    this.flush();
    if (this.nl === false && this.screen.lastChild) { this.put('\n', ''); }
    const line = this.running, out = this.text; this.running = undefined; this.text = undefined;
    this.mode();
    if (line !== undefined) this.w.emit({ type: 'done', line, out: (out || '').replace(/\u001b\[\d*m/g, ''), status: this.t.sh.last, term: this });
    // ce qui a été tapé pendant que le programme tournait, et qu'il n'a pas lu, arrive à bash
    if (this.t.tty.q.length) { const l = CC.decodeUtf8(this.t.tty.q.shift()).replace(/\n$/, ''); setTimeout(() => { if (!this.busy) this.exec(l); }, 0); }
  }
  exec(cmd) {
    if (this.closed) return;
    if (this.busy) return;
    this.flush();
    this.cur = null;
    this.screen.appendChild(h('span.term-cmd', h('span.term-prompt', this.prompt), cmd + '\n'));
    this.size += cmd.length + 30; this.nl = true;
    if (cmd.trim()) this.history.push(cmd);
    this.hpos = this.history.length;
    if (!cmd.trim() && !this.t.sh.jobs.length) { this.scroll(); return; }
    this.busy = true; this.running = cmd; this.text = '';
    this.t.tty.eof = 0;
    this.w.emit({ type: 'cmd', line: cmd.trim(), term: this });
    this.t.feed(cmd);
    this.mode();
    this.w.advance(260000, 40);
    this.w.start();
  }
  // lance une commande même si un programme tourne : on l'interrompt d'abord
  restart(cmd) {
    if (this.busy) { this.t.tty.q.length = 0; this.t.interrupt(); this.w.advance(300000, 60); if (this.busy) { for (const p of this.w.k.userProcs()) if (p.pgid === this.t.tty.fg && p.tty === this.t.tty) this.w.k.kill(this.w.k.init, p.pid, 9); this.w.advance(300000, 60); } }
    this.exec(cmd);
  }
  ctrl(c) {
    if (!this.busy) { if (c === 'c') { this.flush(); this.cur = null; this.screen.appendChild(h('span.term-cmd', h('span.term-prompt', this.prompt), this.input.value + '^C\n')); this.input.value = ''; this.scroll(); } return; }
    if (c === 'c') { this.put('^C', 'term-echo'); this.t.tty.q.length = 0; this.t.interrupt(); }
    if (c === 'z') { this.put('^Z', 'term-echo'); this.t.stop(); }
    if (c === '\\') { this.put('^\\', 'term-echo'); this.t.quit(); }
    // Ctrl+D : envoie d'abord ce qui est tapé (sans saut de ligne) ; sur une ligne vide, c'est la fin de la saisie
    if (c === 'd') { const v = this.input.value; this.input.value = ''; if (v) { this.put(v, 'term-echo'); this.t.tty.feed(CC.strBytes(v)); } else this.t.tty.eof = 1; }
    this.w.emit({ type: 'ctrl', key: c, term: this });
    this.w.advance(50000, 30); this.w.start();
  }
  key(e) {
    const tab = e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey;
    if (!tab) this.tabArmed = null;
    if (e.ctrlKey && !e.altKey && !e.metaKey && ['c', 'z', 'd', '\\'].includes(e.key)) {
      if (e.key === 'c' && String(window.getSelection())) return; // copier du texte
      e.preventDefault(); this.ctrl(e.key); return;
    }
    if (e.ctrlKey && e.key === 'l') { e.preventDefault(); this.clear(); return; }
    if (this.busy) {
      if (tab) { e.preventDefault(); this.insertText('\t'); return; }
      if (e.key === 'Enter') { e.preventDefault(); const v = this.input.value; this.input.value = ''; this.put(v + '\n', 'term-echo'); this.t.tty.feed(CC.strBytes(v + '\n')); this.w.emit({ type: 'input', text: v, term: this }); this.w.advance(20000, 30); this.w.start(); }
      return;
    }
    if (tab) { e.preventDefault(); this.complete(); return; }
    if (e.key === 'Enter') { e.preventDefault(); const cmd = this.input.value; this.input.value = ''; this.exec(cmd); } else if (e.key === 'ArrowUp') { e.preventDefault(); if (this.hpos > 0) { this.hpos--; this.input.value = this.history[this.hpos] || ''; } } else if (e.key === 'ArrowDown') { e.preventDefault(); if (this.hpos < this.history.length) { this.hpos++; this.input.value = this.history[this.hpos] || ''; } }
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
    const prev = before.slice(0, ws).split(/&&|\|\||[|;&]/).pop().trim().split(/\s+/).filter(Boolean);
    const cmd = redir && !prev.length ? 'redir' : prev[0];
    const typed = word.replace(/\\(.)/g, '$1');
    const k = this.w.k, cwd = this.t.proc.cwd, sl = typed.lastIndexOf('/'), dir = sl >= 0 ? typed.slice(0, sl + 1) : '';
    const l = k.vfs.look(cwd, dir || '.');
    const names = l.node && l.node.type === 'dir' ? k.vfs.list(l.path).filter((n) => n[0] !== '.' || typed.slice(sl + 1)[0] === '.').map((n) => [dir + n, k.vfs.get((l.path === '/' ? '' : l.path) + '/' + n)]) : [];
    const files = names.map(([n, x]) => n + (x && x.type === 'dir' ? '/' : ''));
    let cands;
    if (!cmd) cands = typed.includes('/') ? names.filter(([, x]) => x && (x.exe || x.type === 'dir')).map(([n, x]) => n + (x.type === 'dir' ? '/' : '')) : [...new Set([...Object.keys(CC.CMDS), ...CC.SH_BUILTINS, 'man', 'help', 'clear'])];
    else if (typed.startsWith('-') && OPTIONS[cmd]) cands = OPTIONS[cmd];
    else cands = files;
    const found = [...new Set(cands.filter((c) => c.startsWith(typed)))].sort();
    if (!found.length) { this.tabArmed = null; return; }
    if (found.length === 1) {
      const one = found[0];
      const space = one.endsWith('/') || after.startsWith(' ') ? '' : ' ';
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
    this.cur = null;
    this.screen.appendChild(h('span.term-cmd', h('span.term-prompt', this.prompt), v + '\n'));
    this.print(found.map((c) => c.replace(/^\.\//, '')).join('  ') + '\n');
  }
}
UI.Shell = Shell;

/* ce que fait un processus, en clair */
UI.procDoing = function (k, p) {
  if (p.state === 'Z') return 'terminé, en attente d\'un wait() de son père (zombie)';
  if (p.stopped) return 'arrêté (SIGSTOP ou Ctrl+Z)';
  const ts = p.threads.filter((t) => t.state !== 'end');
  const f = (t) => {
    if (t.state !== 'block') return 'calcule';
    const w = t.wait || {};
    if (w.ready && w.ready()) return 'ce qu\'il attendait est arrivé : prêt à continuer';
    let s = w.desc || 'attend';
    if (w.deadline != null) s = s.replace(/ : dort$/, '') + ` : dort encore ${Math.max(0, Math.ceil((w.deadline - k.clock) / 1e6))} s`;
    return s;
  };
  if (ts.length > 1) { const r = ts.filter((t) => t.state !== 'block').length; return `${ts.length} threads (${r} en cours) — principal : ${f(ts[0])}`; }
  return ts.length ? f(ts[0]) : '';
};

})(typeof globalThis !== 'undefined' ? globalThis : this);
