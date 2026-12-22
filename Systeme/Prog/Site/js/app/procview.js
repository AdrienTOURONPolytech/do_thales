/* Révisions Prog Système : les processus en direct (arbre) et l'exécution pas à pas de plusieurs processus à la fois. */
(function (G) {
'use strict';
const UI = G.UI, CC = G.CC;
const h = UI.h;

/* lecture d'une valeur dans les octets d'un instantané */
function readVal(bytes, init, off, t, ps) {
  const n = t.size;
  for (let i = 0; i < n; i++) if (!init[off + i]) return { uninit: true, raw: rawNum(bytes, off, t, ps) };
  return { v: rawNum(bytes, off, t, ps) };
}
function rawNum(bytes, off, t, ps) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (off + t.size > bytes.length) return null;
  if (t.k === 'ptr') return ps === 8 ? dv.getUint32(off + 4, true) * 4294967296 + dv.getUint32(off, true) : dv.getUint32(off, true);
  if (t.k === 'float') return t.size === 4 ? dv.getFloat32(off, true) : dv.getFloat64(off, true);
  if (t.k === 'int') {
    switch (t.size) {
      case 1: return t.signed ? dv.getInt8(off) : dv.getUint8(off);
      case 2: return t.signed ? dv.getInt16(off, true) : dv.getUint16(off, true);
      case 4: return t.signed ? dv.getInt32(off, true) : dv.getUint32(off, true);
      case 8: return t.signed ? dv.getBigInt64(off, true) : dv.getBigUint64(off, true);
    }
  }
  return null;
}
function charRepr(c) {
  const m = { 0: "'\\0'", 10: "'\\n'", 9: "'\\t'", 13: "'\\r'", 39: "'\\''", 92: "'\\\\'" };
  if (m[c] !== undefined) return m[c];
  if (c >= 32 && c < 127) return `'${String.fromCharCode(c)}'`;
  return null;
}
function fmtFloat(x, t) {
  if (Number.isNaN(x)) return 'nan';
  if (!isFinite(x)) return x > 0 ? 'inf' : '-inf';
  if (t.size === 4) return String(Number(x.toPrecision(7)));
  return String(Number(x.toPrecision(15)));
}


/* ---------- enregistrement d'une exécution : une photo de tous les processus à chaque instruction ---------- */
const MAX = 1500;
// « père », « fils 1 », « fils 1.2 »… : nom d'un processus d'après l'ordre des fork ; first : nom du premier, si le programme n'en crée pas d'autre
function namer(first) {
  const names = new Map(), kids = new Map();
  let root = 0;
  return {
    names,
    root(pid) { root = pid; names.set(pid, first || 'père'); },
    child(pid, ppid) { const n = (kids.get(ppid) || 0) + 1; kids.set(ppid, n); const pn = names.get(ppid); names.set(pid, !pn || ppid === root ? `fils ${n}` : pn.replace(/^fils /, 'fils ') + '.' + n); },
    of(pid) { return names.get(pid) || 'PID ' + pid; }
  };
}
const fdName = (of) => {
  if (of.type === 'pipe') return (of.pipe.name ? of.pipe.name.replace(/^.*\//, '') : 'tube ' + of.pipe.id) + (of.canR && of.canW ? ' (lecture et écriture)' : of.canW ? ' (écriture)' : ' (lecture)');
  if (of.type === 'tty' || of.type === 'sortie') return 'terminal';
  if (of.type === 'mq') return 'file ' + of.mq.name;
  return of.path || of.type;
};
UI.record = function (prog, opts) {
  const tr = [], nm = namer(opts.solo && 'programme'), last = new Map(), pipes = new Map();
  let K = null, outN = 0, log = [], cut = false, main = null;
  const text = [];
  // mémoire partagée : relue à chaque étape, car un autre processus peut l'avoir changée
  const kept = new Map();
  const shared = () => {
    const m = new Map();
    for (const p of K.procs.values()) {
      if (p.sys || !p.rt) continue;
      for (const o of p.rt.statics) {
        if (o.kind !== 'mmap' || !o.shared || o.st) continue;
        const k = o.seg.key || o.seg, b = o.seg.u8.subarray(0, Math.min(o.len || o.size, 512));
        if (m.has(k) && m.get(k).length >= b.length) continue;
        let old = kept.get(k);
        if (!old || old.length !== b.length || old.some((x, i) => x !== b[i])) kept.set(k, old = b.slice());
        m.set(k, old);
      }
    }
    return m;
  };
  const awake = (t) => t.state === 'run' || (t.state === 'block' && !!t.wait && !!t.wait.ready && t.wait.ready());
  const view = () => {
    const l = [];
    for (const p of K.procs.values()) {
      if (p.sys || !nm.names.has(p.pid)) continue;
      const fds = [];
      for (const [n, f] of [...p.fds].sort((a, b) => a[0] - b[0])) { if (n > 2 || f.of.type === 'pipe') fds.push([n, fdName(f.of)]); if (f.of.type === 'pipe' && !pipes.has(f.of.pipe)) pipes.set(f.of.pipe, f.of.pipe.name || 'tube ' + f.of.pipe.id); }
      const x = last.get(p.pid) || {};
      l.push({ pid: p.pid, ppid: p.ppid, name: nm.of(p.pid), comm: p.comm, state: p.state === 'Z' ? 'Z' : p.stopped ? 'T' : p.threads.some(awake) ? 'R' : 'S', doing: UI.procDoing(K, p), exit: p.exit, fds,
        tids: p.threads.map((t) => [t.id, t.n, t.tid]),
        ths: p.rt ? p.threads.filter((t) => t.state !== 'end').map((t) => ({ n: t.n, line: t.frames && t.frames.length ? t.frames[t.frames.length - 1].line : 0, block: t.state === 'block', frames: (x.ths && x.ths.get(t.n)) || null })) : [], globals: x.globals || [] });
    }
    return { procs: l, sh: shared(), pipes: [...pipes].filter(([p]) => p.r || p.w || p.len).map(([p, n]) => ({ name: n, len: p.len, r: p.r, w: p.w, txt: CC.decodeUtf8(p.q.slice(p.h, p.h + 60)).replace(/\0/g, '\\0').replace(/\n/g, '\\n') })) };
  };
  const push = (o) => { tr.push(Object.assign({ out: outN, log, t: K.clock }, view(), o)); log = []; };
  const r = CC.run(prog, Object.assign({ seed: 1, stdinClosed: true, maxSteps: 4e5, maxMs: 3000 }, opts, {
    keep: true, // la mémoire des processus encore bloqués à la fin sert à la dernière photo
    setup: (k) => { K = k; },
    spawned: (k, p) => { main = p; nm.root(p.pid); },
    onOutput: (fd, b) => { outN++; text.push([fd, CC.decodeUtf8(b)]); },
    onEvent: (e) => { if (e.type === 'fork') nm.child(e.child, e.pid); const s = evText(e, nm); if (s) log.push(s); },
    stop: () => cut || (K && !K.userProcs().length),
    onTick: (p, th, site, F, kind) => {
      if (cut || p.sys || !p.rt) return;
      if (tr.length >= MAX) { cut = true; return; }
      if (!nm.names.size) nm.root(p.pid); // la première instruction arrive avant spawned()
      let x = last.get(p.pid); if (!x || x.rt !== p.rt) last.set(p.pid, x = { ths: new Map(), rt: p.rt });
      x.ths.set(th.n, p.rt.snapFrames(p.rt.frames)); x.globals = p.rt.snapGlobals();
      // un thread peut modifier les variables d'un autre : on les relit toutes
      if (p.threads.length > 1) for (const t of p.threads) if (t !== th && t.state !== 'end' && t.frames) x.ths.set(t.n, p.rt.snapFrames(t.frames));
      push({ pid: p.pid, tid: th.n, line: site.loc.line, kind, fn: F.fn.name });
    }
  }));
  // arrêté sur une lecture au clavier : la dernière photo montre qui attend, et à quelle ligne
  const w = r.needInput && K.waiting.find((t) => !t.proc.stopped && t.wait && t.wait.tty), F = w && w.frames && w.frames[w.frames.length - 1];
  push(F ? { pid: w.proc.pid, tid: w.n, line: F.line, fn: F.fn.name, kind: 'saisie' } : { pid: 0, line: 0, kind: 'fin' });
  for (const p of r.procs) p.rt = p.kept = null;
  return { r, tr, text, nm, cut, main: main ? main.pid : 0, seed: r.k ? r.k.seed : 0 };
};
/* un événement du noyau, en français */
function evText(e, nm) {
  const w = (p) => nm.of(p), S = (s) => CC.SIGNAME[s] || 'signal ' + s;
  const N = (p) => { const s = w(p); return /^(père|programme|fils)/.test(s) ? 'Le ' + s : s; };
  if (e.pid != null && !nm.names.has(e.pid) && e.type !== 'fork') return null;
  switch (e.type) {
    case 'fork': return `${N(e.pid)} fait un fork() : le ${w(e.child)} (PID ${e.child}) est créé.`;
    case 'eagain': return 'fork() échoue (-1) : trop de processus.';
    case 'exec': return `${N(e.pid)} exécute maintenant un autre programme : ${e.args.join(' ')}`;
    case 'exit': return e.sig ? `${N(e.pid)} est tué par ${S(e.sig)}.` : `${N(e.pid)} se termine avec le code ${e.code}.`;
    case 'orphelin': return `${N(e.pid)} devient orphelin : il est adopté par le processus 1.`;
    case 'reap': return `${N(e.pid)} a été attendu (wait) : il disparaît de la table des processus.`;
    case 'signal': return e.act === 'ignore' || e.act === 'ign' ? (e.sig === 17 ? null : `${N(e.pid)} ignore ${S(e.sig)}.`) : `${N(e.pid)} reçoit ${S(e.sig)}${e.act === 'bloque' ? ' (bloqué : en attente)' : ''}.`;
    case 'routine': return `${N(e.pid)} exécute sa routine pour ${S(e.sig)}.`;
    case 'fusion': return `${S(e.sig)} était déjà en attente : les deux signaux n'en font plus qu'un.`;
    case 'arret': return `${N(e.pid)} est arrêté.`; case 'reprise': return `${N(e.pid)} reprend.`;
    case 'sigpipe': return `${N(e.pid)} écrit dans un tube sans lecteur : SIGPIPE.`;
    case 'perdu': return `${e.n} octet${e.n > 1 ? 's' : ''} encore dans le tampon de printf : perdu${e.n > 1 ? 's' : ''} (${e.how === 'exec' ? 'exec remplace toute la mémoire' : '_exit ne vide pas les tampons'}).`;
    case 'pipe': return `${N(e.pid)} crée un tube : fd[0] = ${e.fd[0]} (lecture), fd[1] = ${e.fd[1]} (écriture).`;
    case 'mmapvide': return `${N(e.pid)} projette un partage de 0 octet : y toucher le tuera (SIGBUS). Il manque ftruncate().`;
    case 'execnull': return `${N(e.pid)} appelle exec sans NULL à la fin de la liste : exec lit n'importe quoi.`;
    case 'thread': return `${N(e.pid)} crée le thread ${e.tid}.`;
  }
  return null;
}
UI.evText = evText; UI.procNamer = namer;

const STATE = { R: 'prêt / en cours', S: 'bloqué', T: 'arrêté', Z: 'zombie' };

// le programme crée des processus ou des threads
UI.usesFork = (code) => /\b(fork|pthread_create)\s*\(/.test(code);
// demande une ligne au clavier pendant un pas à pas ; eof (facultatif) : bouton Ctrl+D
UI.askLine = function (text, ok, eof) {
  const inp = h('input.lines-in.asm-type', { type: 'text', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', placeholder: 'Tape la ligne', 'aria-label': 'Ligne tapée au clavier' });
  const go = () => ok(inp.value);
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  return h('div.asm-ask', h('span', text), h('div.row', inp, h('button.btn.btn-small.btn-primary', { onclick: go }, 'Entrée'), eof ? h('button.btn.btn-small', { onclick: eof, title: 'Fin de la saisie : la lecture suivante renvoie 0 octet' }, 'Ctrl+D') : ''));
};

/* ---------- visualiseur ---------- */
class ProcView {
  // o : {get: () → {files, file, src, args, stdin}, shown: appelé après « Lancer »}
  constructor(o) {
    this.o = o || {};
    this.el = h('div.memview.procview');
    this.idx = 0; this.sched = 'pere'; this.rec = null;
    // ← et → (dans le curseur, le navigateur s'en charge déjà)
    this.el.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && !/^(INPUT|SELECT)$/.test(e.target.tagName)) this.go(this.idx + d); });
    this.args = h('input.pv-args', { type: 'text', spellcheck: 'false', placeholder: 'arguments', 'aria-label': 'Arguments du programme' });
    this.render();
  }
  start() {
    const g = this.o.get();
    this.src = g.src; this.err = null; this.rec = null;
    const b = CC.build(g.files, { Wall: true });
    if (!b.ok) { this.err = b.text; this.render(); return; }
    this.prog = b.prog;
    const args = this.args.value.trim() ? this.args.value.trim().split(/\s+/) : g.args || [];
    this.play(b.prog, { args, stdin: g.stdin || '', stdinClosed: false, now: Math.floor(Date.now() / 1000), files: g.data || [], others: g.others });
    if (this.o.shown) this.o.shown();
  }
  // une ligne tapée au clavier (null : Ctrl+D). On rejoue tout avec cette saisie en plus, et on reste à la même étape
  type(s) {
    const [prog, o] = this.last, i = this.idx;
    this.play(prog, Object.assign({}, o, s === null ? { stdinClosed: true } : { stdin: o.stdin + s + '\n' }));
    this.go(i);
  }
  play(prog, opts, src) {
    if (src) this.src = src;
    try { this.rec = UI.record(prog, Object.assign({ sched: this.sched, solo: !!this.src && !/\b(v?fork|system|popen)\s*\(/.test(this.src) }, opts)); } catch (e) { console.error(e); this.err = 'Erreur interne du simulateur : ' + e.message; this.render(); return; }
    this.last = [prog, opts];
    this.idx = 0;
    this.render();
  }
  go(i) { if (!this.rec) return; this.idx = Math.max(0, Math.min(this.rec.tr.length - 1, i)); this.render(); }
  // prochaine étape d'un processus donné (ou premier événement)
  jump(f) { const t = this.rec.tr; for (let i = this.idx + 1; i < t.length; i++) if (f(t[i])) { this.go(i); return; } this.go(t.length - 1); }
  head() {
    // l'ordre d'exécution n'a de sens que si le programme crée des processus ou des threads
    const src = this.o.get ? this.o.get().src : this.src, sel = src && !UI.usesFork(src) ? '' : h('select.sel', { 'aria-label': 'Ordonnancement', onchange: (e) => { this.sched = e.target.value; if (this.last) this.play(this.last[0], this.last[1]); } }, [['pere', 'après un fork, le père continue d\'abord'], ['fils', 'après un fork, le fils passe d\'abord'], ['hasard', 'ordre au hasard']].map(([v, t]) => h('option', { value: v, selected: v === this.sched }, t)));
    return h('div.pv-head', this.o.get ? h('button.btn.btn-small', { onclick: () => this.start() }, UI.icon('play'), this.rec ? 'Relancer' : 'Lancer pas à pas') : '', this.o.get ? this.args : '', sel);
  }
  // les boutons et le curseur restent en place d'une étape à l'autre : on peut faire glisser le curseur et enchaîner au clavier
  bar(n) {
    const range = h('input.mv-range', { type: 'range', min: 0, max: n - 1, value: this.idx, 'aria-label': 'Étape', oninput: (e) => this.go(Number(e.target.value)) }), step = h('span.mv-step');
    this.pos = () => { range.value = this.idx; step.textContent = `étape ${this.idx + 1}/${n}${this.rec.cut ? '+' : ''}`; };
    return h('div.mv-bar',
      h('button.btn.btn-icon', { title: 'Début', onclick: () => this.go(0) }, UI.icon('back')),
      h('button.btn.btn-icon', { title: 'Étape précédente (←)', onclick: () => this.go(this.idx - 1) }, UI.icon('prev')),
      h('button.btn.btn-icon', { title: 'Étape suivante (→)', onclick: () => this.go(this.idx + 1) }, UI.icon('next')),
      h('button.btn.btn-small', { title: 'Aller au prochain événement : fork, fin d\'un processus, signal…', onclick: () => this.jump((x) => x.log.length) }, 'événement suivant'),
      range, step);
  }
  render() {
    if (!this.rec || this.shown !== this.rec) this.frame();
    if (this.rec) this.step();
  }
  frame() {
    this.shown = this.rec;
    UI.clear(this.el);
    this.el.appendChild(this.head());
    if (this.err) { this.el.appendChild(h('pre.code.plain', this.err)); return; }
    if (!this.rec) { this.el.appendChild(h('p.mv-empty', 'Exécute ton programme instruction par instruction et vois ce que fait chaque processus : sa ligne, ses variables, ses descripteurs, le contenu des tubes.')); return; }
    this.el.appendChild(this.bar(this.rec.tr.length));
    this.el.appendChild(this.body = h('div'));
  }
  step() {
    const { tr, text } = this.rec, s = tr[this.idx], el = this.body;
    this.pos();
    UI.clear(el);
    const cur = s.procs.find((p) => p.pid === s.pid);
    const where = s.kind === 'fin' ? (this.rec.cut ? 'Arrêté ici : l\'exécution est trop longue pour être montrée en entier.' : this.rec.r.deadlock ? this.stuck() : this.rec.r.why === 'ops' ? 'Arrêté par le simulateur : boucle infinie.' : this.rec.nm.names.size === 1 ? 'Fin : le programme est terminé.' : 'Fin : tous les processus sont terminés.')
      : this.who(cur, s) + `${s.line}${s.fn && s.fn !== 'main' ? ` (dans ${s.fn})` : ''}`;
    el.appendChild(h('div.mv-where', { 'aria-live': 'polite' }, h('span.pv-dot.' + this.color(s.pid)), where, s.t >= 1e5 ? h('span.mv-dim', `   après ${(s.t / 1e6).toFixed(1).replace('.', ',')} s`) : ''));
    if (s.log.length) el.appendChild(h('ul.pv-log', s.log.slice(-6).map((x) => h('li', x))));
    if (s.kind === 'saisie') el.appendChild(UI.askLine('Le programme attend une saisie au clavier.', (t) => this.type(t), () => this.type(null)));
    const grid = h('div.mv-grid');
    if (this.src) grid.appendChild(h('div.mv-code', this.code(s)));
    const col = h('div.mv-mem');
    this.sh = s.sh;
    for (const p of s.procs) col.appendChild(this.proc(p, s));
    if (!s.procs.length) col.appendChild(h('p.mv-dim', 'Plus aucun processus.'));
    for (const t of s.pipes) col.appendChild(h('div.pv-pipe', h('div.pv-pipe-t', t.name, h('span.mv-dim', ` ${t.w} écrivain${t.w > 1 ? 's' : ''} → ${t.r} lecteur${t.r > 1 ? 's' : ''}`)), h('div.pv-pipe-c' + (t.len ? '' : '.vide'), t.len ? `"${t.txt}${t.len > 60 ? '…' : ''}"  (${t.len} octet${t.len > 1 ? 's' : ''})` : 'vide')));
    grid.appendChild(col);
    el.appendChild(grid);
    el.appendChild(h('div.mv-title', 'Sortie à cet instant'));
    el.appendChild(h('pre.mv-out', text.slice(0, s.out).map((x) => x[1]).join('') || ' '));
    const l = el.querySelector('.pv-cur'); if (l && l.scrollIntoView) { const b = l.closest('.codeview'); if (b) b.scrollTop = Math.max(0, l.offsetTop - b.offsetTop - 120); }
  }
  // « Fils 1, thread 2 — ligne » ; un programme seul : « Ligne »
  who(p, s) {
    const l = [p && p.name !== 'programme' ? p.name : '', s.tid ? 'thread ' + s.tid : ''].filter(Boolean).join(', ');
    return l ? l[0].toUpperCase() + l.slice(1) + ' — ligne ' : 'Ligne ';
  }
  // plus aucun processus ne peut avancer
  stuck() {
    const { r, nm } = this.rec, alone = nm.names.size === 1, one = alone && r.blocked[0].waits.length < 2;
    const sig = r.blocked.some((b) => b.waits.some((w) => /attend un signal$/.test(w.desc)));
    return 'Plus rien ne bouge : ' + (one ? 'le programme attend' : `tous les ${alone ? 'threads' : 'processus'} attendent`)
      + (sig ? `, et seul un signal envoyé d'un autre terminal peut ${one ? 'le' : 'les'} réveiller.` : one ? ' pour toujours.' : ' (interblocage).');
  }
  color(pid) { const i = [...this.rec.nm.names.keys()].indexOf(pid); return i < 0 ? 'pc-x' : 'pc-' + (i % 7); }
  // le code, avec une étiquette par processus en face de sa ligne
  code(s) {
    const lines = UI.highlightC(this.src).split('\n'), box = h('div.codeview'), at = new Map();
    for (const p of s.procs) if (p.comm === (s.procs[0] || {}).comm || p.ths.length) for (const t of p.ths) { const l = p.pid === s.pid && t.n === s.tid ? s.line : t.line; if (l) { if (!at.has(l)) at.set(l, []); at.get(l).push([p, t]); } }
    lines.forEach((l, i) => {
      const here = (at.get(i + 1) || []).filter(([p, t]) => p.name !== 'programme' || t.n || p.ths.length > 1 || s.line !== i + 1); // un programme seul : sa ligne est déjà surlignée
      box.appendChild(h('div.cv-line' + (s.line === i + 1 ? '.cv-hl.pv-cur' : ''), h('span.cv-n', String(i + 1)), h('span.cv-c', { html: l || ' ' }), here.map(([p, t]) => h('span.pv-tag.' + this.color(p.pid), p.name + (t.n ? ' · thread ' + t.n : '')))));
    });
    return box;
  }
  proc(p, s) {
    const box = h('div.pv-proc.' + this.color(p.pid) + (p.pid === s.pid ? '.on' : '') + (p.state === 'Z' ? '.zombie' : ''),
      h('div.pv-ph', h('strong', p.name), h('span.mv-dim', ` PID ${p.pid}` + (p.name === 'programme' && !/\bgetppid\b/.test(this.src || '') ? '' : `, père ${p.ppid}`)), h('span.pv-st.st-' + p.state, STATE[p.state])));
    box.appendChild(h('div.pv-do', p.state === 'Z' ? (p.exit && p.exit.sig ? `tué par ${CC.SIGNAME[p.exit.sig]}` : `code de sortie ${p.exit ? p.exit.code : '?'}`) + ' : attend le wait() de son père' : p.doing + (p.comm !== 'main' && !p.ths.length ? ` (programme ${p.comm})` : '')));
    if (p.state === 'Z') return box;
    this.cur = p;
    this.all = [];
    for (const t of p.ths) for (const f of t.frames || []) for (const v of f.vars) this.all.push(v);
    this.all.push(...p.globals);
    for (const t of p.ths) {
      if (!t.frames) continue;
      if (p.ths.length > 1) box.appendChild(h('div.pv-th', t.n ? 'thread ' + t.n : 'thread principal', t.block ? h('span.mv-dim', ' (bloqué)') : ''));
      for (const f of t.frames.slice().reverse()) { if (t.frames.length > 1) box.appendChild(h('div.mv-dim.mv-pad', f.name + '()')); for (const v of f.vars) box.appendChild(this.row(v)); }
    }
    if (p.globals.length) { box.appendChild(h('div.mv-dim.mv-pad', 'globales')); for (const v of p.globals) box.appendChild(this.row(v)); }
    if (p.fds.length) box.appendChild(h('div.pv-fds', p.fds.map(([n, t]) => h('span.pv-fd', h('b', String(n)), ' ' + t))));
    return box;
  }
  row(v) {
    const x = v.type && v.type.k === 'ptr' && v.to && v.to[0];
    let val = x && x.key ? this.block(x, v.type.to) : v.str != null ? JSON.stringify(v.str) : this.valStr(v, 0, v.type);
    if (x && x.kind) val = val.split('\u0001')[0] + '\u0001' + (x.kind === 'heap' ? `bloc de ${x.size} octets (malloc)` : `${x.name}, ${x.size} octets`);
    else if (v.type && v.type.td === 'pthread_t') { const t = (this.cur.tids || []).find((y) => y[1] && y[0] === Number(val)); if (t) val += '\u0001identifiant du thread ' + t[1]; }
    const [main, note] = val.split('\u0001');
    return h('div.mv-var.pv-var' + (val === '?' ? '.mv-uninit' : ''), h('span.mv-name', v.name || '?'), h('span.mv-val', main === '?' ? '? (pas initialisée)' : main, note ? h('span.mv-note', note) : ''));
  }
  get ps() { return 8; }
  // nom lisible d'une adresse : « &t[2] », « &p->x », « bloc du tas + 8 »
  target(a) {
    if (!a) return 'NULL';
    for (const o of this.all) {
      if (a >= o.addr && a < o.addr + Math.max(o.size, 1)) {
        const off = a - o.addr;
        const base = o.name || (o.kind === 'heap' ? `bloc de ${o.size} octets` : '?');
        // pointeur vers un bloc déjà libéré : on le signale (pointeur « pendant »)
        if (o.kind === 'heap' && o.freed) return `${off ? base + ' + ' + off : base} DÉJÀ LIBÉRÉ (pointeur pendant : ne plus l'utiliser)`;
        if (!off) return o.kind === 'heap' ? `début du ${base}` : '&' + base;
        if (o.type && o.type.k === 'array' && o.type.of.size && off % o.type.of.size === 0) return `&${base}[${off / o.type.of.size}]`;
        return o.kind === 'heap' ? `${base} + ${off}` : `&${base} + ${off} octets`;
      }
    }
    return '0x' + a.toString(16);
  }
  // types du système : on montre ce qu'ils veulent dire, pas leurs octets
  sysVal(o, off, t) {
    const at = (i) => (o.init[off + i] ? new DataView(o.bytes.buffer, o.bytes.byteOffset).getInt32(off + i, true) : null);
    const f = (n) => { const x = (t.fields || []).find((y) => y.name === n); return x ? this.valStr(o, off + x.offset, x.type).split('\u0001')[0] : '?'; };
    if (off + t.size > o.bytes.length) return null;
    switch (t.td || t.tag) {
      case 'sem_t': return at(8) === 0x5e3a ? 'sémaphore à ' + at(0) : '? (sem_init pas encore fait)';
      case 'pthread_mutex_t': { if (at(0) === null) return '? (pas initialisé)'; if (!at(0)) return 'mutex libre'; const w = (this.cur.tids || []).find((x) => x[2] === at(8)); return 'mutex pris' + (w ? (w[1] ? ' par le thread ' + w[1] : ' par le thread principal') : ''); }
      case 'pthread_cond_t': return at(0) === null ? '? (pas initialisée)' : 'condition';
      case 'sigset_t': {
        if (at(0) === null) return '? (pas initialisé)';
        const l = [];
        for (let s = 1; s <= 31; s++) if (o.bytes[off + ((s - 1) >> 3)] >> ((s - 1) & 7) & 1) l.push(CC.SIGNAME[s]);
        return l.length > 28 ? '{tous les signaux}' : l.length ? '{' + l.join(', ') + '}' : 'ensemble vide';
      }
      case 'sigaction': {
        const fl = (t.fields || []).find((y) => y.name === 'sa_flags'), v = fl ? at(fl.offset) : null, F = [[1, 'SA_NOCLDSTOP'], [2, 'SA_NOCLDWAIT'], [4, 'SA_SIGINFO'], [0x10000000, 'SA_RESTART'], [0x40000000, 'SA_NODEFER'], [0x80000000, 'SA_RESETHAND']];
        const h0 = at(0) === null ? '?' : at(0) === 0 && !at(4) ? 'SIG_DFL' : at(0) === 1 && !at(4) ? 'SIG_IGN' : o.to && o.to[off] && o.to[off].fn || '?';
        return `{.${v !== null && v & 4 ? 'sa_sigaction' : 'sa_handler'} = ${h0}, .sa_mask = ${f('sa_mask')}, .sa_flags = ${v === null ? '?' : F.filter((x) => (v & x[0]) !== 0).map((x) => x[1]).join(' | ') || v}}`;
      }
      case 'stat': return `{.st_mode = ${at(24) === null ? '?' : '0' + (at(24) >>> 0).toString(8)}, .st_size = ${f('st_size')}, …}`;
    }
    return null;
  }
  // ce qu'il y a au bout d'un pointeur (mémoire partagée, malloc)
  block(x, t) {
    const sh = x.key && this.sh && this.sh.get(x.key);
    if (sh) {
      x = Object.assign({}, x, { bytes: sh.slice(x.off, x.off + x.n), str: null });
      if (t && t.isChar) { const e = x.bytes.indexOf(0), c = x.bytes.slice(0, e < 0 ? 0 : e); if (e >= 0 && c.every((y) => y >= 32 || (y > 8 && y < 14))) return JSON.stringify(CC.decodeUtf8(c)); }
    }
    if (x.str != null) return JSON.stringify(x.str);
    if (!t || !t.size || t.k === 'void') return `${x.size} octets`;
    const n = Math.floor(x.n / t.size);
    if (n < 1) return '?';
    return this.valStr(x, 0, n === 1 ? t : { k: 'array', of: t, n, size: n * t.size });
  }
  valStr(o, off, t) {
    if (!t) return '?';
    if (t.k === 'struct' || t.k === 'union') { const s = this.sysVal(o, off, t); if (s) return s; }
    if (t.k === 'array') {
      const n = t.n || 0;
      if (t.of.isChar) {
        // chaîne : les caractères jusqu'au premier '\0' ; une note (après \u0001) dit où il est
        if (!o.init[off] && !o.init[off + 1]) return '?';
        let s = '', end = -1, i = 0, uninit = 0;
        for (; i < n && i < 64; i++) {
          if (!o.init[off + i]) {
            let j = i; while (j < n && !o.init[off + j]) j++;
            if (j - i > 3 || j >= n) { uninit = j - i; i = j - 1; if (j >= n) break; s += '?…'; continue; }
            s += '?'; continue;
          }
          const c = o.bytes[off + i];
          if (c === 0) { end = i; break; }
          s += c === 10 ? '\\n' : c === 9 ? '\\t' : c >= 32 && c < 127 ? String.fromCharCode(c) : '·';
        }
        if (end >= 0) return `"${s}"\u0001'\\0' en case ${end} sur ${n}`;
        if (i >= 64 && n > 64) return `"${s}…"`;
        return `"${s}"\u0001` + (uninit ? `puis ${uninit} case${uninit > 1 ? 's' : ''} non initialisée${uninit > 1 ? 's' : ''} : ` : '') + `pas de '\\0' !`;
      }
      const parts = [];
      for (let i = 0; i < Math.min(n, 16); i++) parts.push(this.valStr(o, off + i * t.of.size, t.of).split('\u0001')[0]);
      return '{' + parts.join(', ') + (n > 16 ? ', …' : '') + '}';
    }
    if (t.k === 'struct' || t.k === 'union') {
      return '{' + (t.fields || []).filter((f) => !/^__/.test(f.name)).map((f) => `.${f.name} = ${this.valStr(o, off + f.offset, f.type).split('\u0001')[0]}`).join(', ') + '}';
    }
    const r = readVal(o.bytes, o.init, off, t, this.ps);
    if (r.uninit) return '?';
    const v = r.v;
    if (v === null || v === undefined) return '?';
    if (t.k === 'ptr') {
      const x = o.to && o.to[off];
      if (v === 0) return 'NULL';
      if (!x) return this.target(v);
      return x.fn ? x.fn : x.list ? '{' + x.list.map((s) => (s === null ? 'NULL' : JSON.stringify(s))).join(', ') + '}' : x.kind ? this.block(x, t.to) : JSON.stringify(x.str);
    }
    if (t.k === 'float') return fmtFloat(v, t);
    if (t.isChar) { const c = charRepr(v & 255); return c ? `${v} ${c}` : String(v); }
    return String(v);
  }
}
UI.ProcView = ProcView;

/* ---------- arbre des processus en direct (onglet « Processus » du terminal) ---------- */
class ProcTree {
  constructor(world) { this.w = world; this.el = h('div.memview.proctree'); this.render(); }
  render() {
    const k = this.w.k, all = [...k.procs.values()];
    UI.clear(this.el);
    const kids = (p) => all.filter((q) => q.ppid === p.pid && q !== p);
    const node = (p) => {
      const st = CC.procStat(k, p)[0];
      const li = h('li', h('div.pt-p' + (p.sys ? '.sys' : '') + (st === 'Z' ? '.zombie' : ''), h('span.pv-st.st-' + st, { title: STATE[st] || '' }, st), h('b', p.comm), h('span.mv-dim', ` ${p.pid}`), p.sys ? '' : h('span.pt-d', UI.procDoing(k, p))));
      const c = kids(p); if (c.length) li.appendChild(h('ul', c.slice(0, 60).map(node), c.length > 60 ? h('li.mv-dim', `… et ${c.length - 60} autres`) : ''));
      return li;
    };
    this.el.appendChild(h('ul.pt', node(k.init)));
    const pipes = new Map(); for (const p of all) for (const [, f] of p.fds) if (f.of.type === 'pipe') pipes.set(f.of.pipe, 1);
    for (const t of pipes.keys()) this.el.appendChild(h('div.pv-pipe', h('div.pv-pipe-t', t.name || 'tube ' + t.id, h('span.mv-dim', ` ${t.w} écrivain${t.w > 1 ? 's' : ''} → ${t.r} lecteur${t.r > 1 ? 's' : ''}`)), h('div.pv-pipe-c' + (t.len ? '' : '.vide'), t.len ? `${t.len} octets en attente` : 'vide')));
    const u = k.userProcs();
    if (u.length) this.el.appendChild(h('p', h('button.btn.btn-small', { onclick: () => this.w.killAll() }, `Tout arrêter (${u.length} processus, SIGKILL)`)));
    this.el.appendChild(h('p.mv-dim', 'R : prêt ou en cours, S : bloqué (dort, attend…), T : arrêté, Z : zombie. systemd (1) adopte les orphelins.'));
  }
}
UI.ProcTree = ProcTree;

})(typeof globalThis !== 'undefined' ? globalThis : this);
