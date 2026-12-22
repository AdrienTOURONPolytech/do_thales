/* Révisions Systèmes : assembleur RISC-V dans la page (éditeur, console, exécution pas à pas avec les registres et la mémoire),
   et l'exercice « programme en assembleur » vérifié par des tests. Le simulateur est dans js/engine/riscv.js. */
(function (G) {
'use strict';
const UI = G.UI, RV = G.RV;
const h = UI.h;
const inline = (t) => UI.md(t).replace(/^<p>|<\/p>\n?$/g, '');
const lines = (s) => UI.lines(s);
const errLine = (e) => h('div.term-err', { html: (e.line ? `ligne ${e.line} : ` : '') + inline(e.msg) });

/* ---------- pas à pas : une photo de la machine après chaque ligne exécutée ---------- */
const MAX = 3000;
RV.record = function (prog, input) {
  const m = new RV.Machine(prog, { input: (input || []).slice() }), tr = [], used = new Set();
  for (const t of prog.text) { for (const r of [t.rd, t.rs, t.rt, t.op === 'call' || t.op === 'ret' ? 1 : 0]) if (r) used.add(r); if (t.op === 'ecall') { used.add(10); used.add(11); } }
  const vars = () => prog.vars.map((v) => RV.show(m, v));
  const push = (o) => tr.push(Object.assign({ x: m.x.slice(), chg: m.chg, out: m.bytes.length, vars: tr.length && !m.wr ? tr[tr.length - 1].vars : vars(), wr: m.wr, next: m.line }, o));
  push({ line: 0, say: 'Départ : rien n\'est encore exécuté. La machine commence au label `__start`.' });
  while (m.state === 'run' && tr.length < MAX) {
    m.step();
    if (m.state === 'input') break;
    if (m.state === 'error') { push({ line: m.err.line || 0, err: m.err.msg, say: '' }); break; }
    push({ line: m.cur, say: m.say });
  }
  return { m, tr, used, cut: m.state === 'run', wait: m.state === 'input' };
};
class AsmSteps {
  // o : {get: () → {src, input: [lignes]}} : la source vient de l'éditeur ; sinon, play(src, lignes)
  constructor(o) {
    this.o = o || {}; this.idx = 0; this.rec = null; this.all = false; this.typed = [];
    this.el = h('div.memview.procview.asmview');
    this.el.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && !/^(INPUT|SELECT)$/.test(e.target.tagName)) this.go(this.idx + d); });
    this.render();
  }
  start() { const g = this.o.get(); this.typed = (g.input || []).slice(); this.play(g.src, this.typed); }
  play(src, input) {
    const b = RV.assemble(src);
    this.src = src; this.typed = (input || []).slice(); this.errs = b.ok ? null : b.errors; this.prog = b.prog; this.idx = 0;
    this.rec = b.ok ? RV.record(b.prog, this.typed) : null;
    this.render();
  }
  go(i) { if (!this.rec) return; this.idx = Math.max(0, Math.min(this.rec.tr.length - 1, i)); this.render(); }
  type(s) { this.typed.push(s); const i = this.idx; this.rec = RV.record(this.prog, this.typed); this.idx = Math.min(i + 1, this.rec.tr.length - 1); this.render(); }
  bar(n) {
    const range = h('input.mv-range', { type: 'range', min: 0, max: n - 1, value: this.idx, 'aria-label': 'Étape', oninput: (e) => this.go(Number(e.target.value)) }), step = h('span.mv-step');
    this.pos = () => { range.value = this.idx; step.textContent = `étape ${this.idx}/${n - 1}${this.rec.cut ? '+' : ''}`; };
    return h('div.mv-bar',
      h('button.btn.btn-icon', { title: 'Début', onclick: () => this.go(0) }, UI.icon('back')),
      h('button.btn.btn-icon', { title: 'Étape précédente (←)', onclick: () => this.go(this.idx - 1) }, UI.icon('prev')),
      h('button.btn.btn-icon', { title: 'Étape suivante (→)', onclick: () => this.go(this.idx + 1) }, UI.icon('next')), range, step);
  }
  render() {
    if (!this.rec || this.shown !== this.rec) this.frame();
    if (this.rec) this.step();
  }
  frame() {
    this.shown = this.rec;
    UI.clear(this.el);
    if (this.o.get) this.el.appendChild(h('div.pv-head', h('button.btn.btn-small', { onclick: () => this.start() }, UI.icon('play'), this.rec ? 'Relancer' : 'Lancer pas à pas')));
    if (this.errs) { this.el.appendChild(h('div.asm-errs', this.errs.map(errLine))); return; }
    if (!this.rec) { this.el.appendChild(h('p.mv-empty', 'Exécute ton programme ligne par ligne et vois ce que chaque instruction change dans les registres et en mémoire.')); return; }
    this.el.appendChild(this.bar(this.rec.tr.length));
    this.el.appendChild(this.body = h('div'));
  }
  // une valeur de registre qui est une adresse connue : « adresse de msg », « ligne 12 »
  note(r, v) {
    const p = this.prog, a = v >>> 0;
    for (const x of p.vars) { const n = x.items.reduce((s, it) => s + it.n * (it.kind === 'int' ? it.w : 1), 0); if (a >= x.addr && a < x.addr + Math.max(n, 1)) return `adresse de ${x.name}${a > x.addr ? ' + ' + (a - x.addr) : ''}`; }
    const i = p.byAddr.get(a); if (i !== undefined) return `adresse du code, ligne ${p.text[i].line}`;
    return r === 2 ? 'sommet de la pile' : '';
  }
  step() {
    const s = this.rec.tr[this.idx], el = this.body, last = this.idx === this.rec.tr.length - 1;
    this.pos(); UI.clear(el);
    el.appendChild(h('div.mv-where', { 'aria-live': 'polite' }, s.line ? h('strong', `Ligne ${s.line}`) : '', s.line && s.say ? ' : ' : '', s.err ? h('span.fb-ko', { html: inline(s.err) }) : h('span', { html: inline(s.say) })));
    if (last && this.rec.wait) {
      const inp = h('input.lines-in.asm-type', { type: 'text', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', placeholder: 'Tape la ligne puis Entrée', 'aria-label': 'Ligne tapée au clavier' });
      const ok = () => this.type(inp.value);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ok(); } });
      el.appendChild(h('div.asm-ask', h('span', `Ligne ${s.next} : le programme attend une saisie au clavier.`), h('div.row', inp, h('button.btn.btn-small.btn-primary', { onclick: ok }, 'Entrée'))));
    } else if (last && this.rec.cut) el.appendChild(h('div.fb-warn', 'Arrêté ici : l\'exécution est trop longue pour être montrée en entier (boucle infinie ?).'));
    const code = UI.codeView(this.src, { lang: 'asm', hl: s.line });
    const next = !s.err && s.next && code.children[s.next - 1]; if (next) next.classList.add('asm-next');
    const regs = [...Array(32).keys()].filter((r) => r && (this.all || this.rec.used.has(r) || (s.chg && s.chg.r === r)));
    const role = (n) => RV.ROLE[n] || RV.ROLE[n[0]];
    const col = h('div.mv-mem',
      h('div.asm-box', h('div.mv-title', 'Registres', h('button.asm-all', { type: 'button', onclick: () => { this.all = !this.all; this.render(); } }, this.all ? 'seulement ceux du programme' : 'voir les 32')),
        h('div.asm-regs', regs.map((r) => { const n = RV.ABI[r], v = s.x[r], t = this.note(r, v), ch = s.chg && s.chg.r === r; return h('div.asm-reg' + (ch ? '.on' : ''), { title: `${n} (x${r}) : ${role(n)}` }, h('span.mv-name', n), h('span.mv-val', t && r !== 2 ? RV.hex(v) : String(v), t ? h('span.mv-note', t) : ''), ch ? h('span.asm-old', `avant : ${s.chg.old}`) : ''); }))),
      this.prog.vars.length ? h('div.asm-box', h('div.mv-title', 'Mémoire'), this.prog.vars.map((v, i) => { const wr = s.wr && s.wr.a < v.addr + 4096 && s.wr.a >= v.addr && !this.prog.vars.some((w) => w.addr > v.addr && w.addr <= s.wr.a); return h('div.asm-var' + (wr ? '.on' : ''), h('span.mv-name', v.name), h('span.mv-val', s.vars[i]), h('span.mv-note', `.${v.sec}, ${RV.hex(v.addr)}`)); })) : '');
    el.appendChild(h('div.mv-grid', h('div.mv-code', code), col));
    el.appendChild(h('div.mv-title', 'Affiché à cet instant'));
    el.appendChild(h('pre.mv-out', new TextDecoder().decode(Uint8Array.from(this.rec.m.bytes.slice(0, s.out))) || ' '));
    const cur = code.querySelector('.cv-hl') || next; if (cur) code.scrollTop = Math.max(0, cur.offsetTop - code.offsetTop - 120);
  }
}
UI.AsmSteps = AsmSteps;

/* ---------- espace de travail : éditeur, console, pas à pas, tests ---------- */
const p2hide = (t, on) => { t.p.style.display = on ? '' : 'none'; };
class AsmBox {
  // o : {code, onChange, stdin: lignes proposées au pas à pas, tests: bool, paper}
  constructor(o) {
    this.o = o || {};
    this.ed = new UI.Editor({ value: this.o.code || '', paper: this.o.paper, minLines: 12, mode: 'asm', onChange: (v) => { if (this.o.onChange) this.o.onChange(v); }, onRun: () => this.run() });
    this.screen = h('div.term-screen');
    this.input = h('input.term-input', { type: 'text', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-label': 'Saisie au clavier' });
    this.line = h('div.term-line', { hidden: true }, h('span.term-prompt', '> '), this.input);
    this.input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); this.typed(this.input.value); } });
    const term = h('div.terminal', { onclick: () => { if (!window.getSelection().toString()) this.input.focus({ preventScroll: true }); } }, this.screen, this.line);
    this.term = term;
    this.steps = new AsmSteps({ get: () => ({ src: this.ed.value, input: lines(this.o.stdin) }) });
    this.tabs = {}; this.tabBar = h('div.ws-tabs'); this.panes = h('div.ws-panes');
    this.mk('console', 'Console', 'terminal', h('div.term-wrap', term));
    this.mk('steps', 'Pas à pas', 'step', this.steps.el);
    if (this.o.tests) { this.testsEl = h('div.ws-tests', h('p.mv-empty', 'Clique sur « Vérifier » pour lancer les tests.')); this.mk('tests', 'Tests', 'check', this.testsEl); }
    this.runBtn = h('button.btn.btn-primary', { onclick: () => this.run(), title: 'Assembler puis exécuter (Ctrl+Entrée)' }, UI.icon('play'), 'Exécuter');
    this.actions = h('div.ws-actions', this.runBtn);
    this.bottom = h('div.ws-bottom', this.tabBar, this.panes);
    this.el = h('div.workspace', h('div.ws-editor', h('div.ws-edhead', h('span.ws-file', 'main.s'), this.actions), this.ed.el), this.bottom);
    this.say('Clique sur « Exécuter ». Si le programme lit au clavier, tu taperas ta réponse ici.', 'term-dim');
    this.tab('console');
  }
  mk(id, label, icon, el) {
    const b = h('button.ws-tab', { onclick: () => { this.tab(id); if (id === 'steps') this.steps.start(); } }, UI.icon(icon), label), p = h('div.ws-pane', el);
    this.tabBar.appendChild(b); this.panes.appendChild(p); this.tabs[id] = { b, p };
  }
  tab(id) { for (const [k, t] of Object.entries(this.tabs)) { t.b.classList.toggle('on', k === id); p2hide(t, k === id); } }
  reveal() { UI.Workspace.prototype.reveal.call(this); }
  get code() { return this.ed.value; }
  set code(v) { this.ed.value = v; this.ed.mark([]); }
  say(t, cls) { this.screen.appendChild(h('div' + (cls ? '.' + cls : ''), t)); this.scroll(); }
  scroll() { this.term.scrollTop = this.term.scrollHeight; }
  // assemble et lance ; l'affichage arrive au fur et à mesure
  run() {
    this.tab('console'); clearTimeout(this.timer);
    UI.clear(this.screen); this.line.hidden = true;
    const b = RV.assemble(this.ed.value);
    this.ed.mark(b.ok ? [] : b.errors.map((e) => [e.line, 'error']));
    if (!b.ok) { this.m = null; this.screen.appendChild(h('div', b.errors.map(errLine))); this.scroll(); this.reveal(); return; }
    this.m = new RV.Machine(b.prog, {}); this.seg = null; this.from = 0;
    this.tick(); this.reveal();
  }
  tick() {
    const m = this.m;
    m.run(m.steps + 100000); m.loop = false;
    if (m.bytes.length > this.from) {
      if (!this.seg) { this.seg = h('span.term-out'); this.screen.appendChild(this.seg); }
      this.seg.textContent = new TextDecoder().decode(Uint8Array.from(m.bytes.slice(this.from, this.from + 20000)));
    }
    if (m.state === 'run') {
      if (m.steps < 4e6 && m.bytes.length < 20000) { this.timer = setTimeout(() => this.tick(), 0); return; }
      this.say(m.bytes.length >= 20000 ? 'Arrêté : le programme affiche sans fin. Sa boucle se termine-t-elle ?' : 'Arrêté : le programme ne se termine pas (boucle infinie ?).', 'term-warn');
    } else if (m.state === 'input') { this.line.hidden = false; this.input.value = ''; this.input.focus({ preventScroll: true }); } else if (m.state === 'error') {
      this.screen.appendChild(h('div', errLine(m.err)));
      if (m.err.line) this.ed.mark([[m.err.line, 'error']]);
    } else this.say(`[programme terminé${m.exit ? ', code ' + m.exit : ''}]`, 'term-dim');
    this.scroll();
  }
  typed(s) {
    if (!this.m || this.m.state !== 'input') return;
    this.screen.appendChild(h('span.term-out.term-echo', s + '\n'));
    this.seg = null; this.from = this.m.bytes.length; this.line.hidden = true;
    this.m.type(s); this.tick();
  }
}
UI.AsmBox = AsmBox;

/* ---------- correction : assemble, lance les tests, vérifie les exigences ----------
   test : {stdin, out | outRe, code, check(r) → true ou message, name, note} */
const bare = (s) => s.split('\n').map((l) => RV.strip(l)).join('\n');
UI.asmBare = bare;
UI.gradeAsm = function (ex, code) {
  const b = RV.assemble(code), tests = ex.tests || [], reqFails = [];
  if (!b.ok) return { b, res: [], pass: 0, total: tests.length, reqFails, allOk: false };
  const res = tests.map((t) => {
    const r = RV.exec(b, { input: lines(t.stdin), max: t.max || 500000 }), issues = [];
    let ok = !r.err && !r.loop;
    if (r.err) issues.push((r.err.line ? `Ligne ${r.err.line} : ` : '') + r.err.msg);
    if (r.loop) issues.push('Le programme ne se termine pas : boucle infinie ?');
    if (t.out !== undefined && UI.normOut(r.out) !== UI.normOut(t.out)) ok = false;
    if (t.outRe && !new RegExp(t.outRe).test(r.out)) ok = false;
    if (t.code !== undefined && r.exit !== t.code) { ok = false; issues.push(`Code de fin obtenu : ${r.exit}, attendu : ${t.code}.`); }
    if (t.check) { const c = t.check(r, code); if (c !== true) { ok = false; if (c) issues.push(c); } }
    return { t, r, ok, got: r.out, issues };
  });
  const src = bare(code);
  for (const m of ex.must || []) { const no = m[0][0] === '!'; if (new RegExp(no ? m[0].slice(1) : m[0], 'm').test(src) === no) reqFails.push(m[1]); }
  const pass = res.filter((x) => x.ok).length;
  return { b, res, pass, total: tests.length, reqFails, allOk: pass === tests.length && !reqFails.length };
};

/* ---------- l'exercice : écrire (ou réparer) un programme en assembleur ---------- */
UI.Ex.asm = function (ex, done, ctx) {
  const S = UI.Store, st = S.state.ex[ex.id], paper = !!(ctx && ctx.paper);
  const left = h('div.ex-statement', h('div.md', { html: UI.md(ex.q) }));
  if (ex.example) left.appendChild(h('div.md', { html: UI.md('**Exemple d\'exécution :**\n```term\n' + ex.example + '\n```') }));
  const ws = new AsmBox({ code: st && st.code != null ? st.code : ex.starter || '', onChange: (v) => S.saveCode(ex.id, v), tests: true, paper, stdin: ex.stdin });
  let locked = paper, feedback = '';
  const label = h('span', paper ? 'Rendre ma copie' : 'Vérifier');
  if (paper) {
    ws.runBtn.style.display = ws.tabs.steps.b.style.display = 'none';
    ws.ed.o.onRun = null;
    left.prepend(h('div.callout.callout-paper', h('div.callout-t', 'Mode papier'), h('p', 'Comme à l\'examen : écris tout le programme sans l\'assembler, relis-le, puis rends ta copie. Ensuite, tu pourras l\'exécuter et le corriger.'),
      h('button.btn.btn-small', { onclick: () => { const e = S.state.ex[ex.id] || (S.state.ex[ex.id] = { tries: 0, best: 0, hints: 0, t: 0 }); e.paperOff = true; S.changed(); done(false, true); } }, 'Revenir à l\'éditeur normal pour cet exercice')));
  }
  const solution = (open) => (ex.solution ? h('details.solution', open ? { open: true } : null, h('summary', 'Voir une solution'), UI.codeView(ex.solution, { lang: 'asm' }), ex.solExpl ? h('div.md', { html: UI.md(ex.solExpl) }) : '') : '');
  const hints = ex.hints || [], hintBox = h('div.hints');
  let shown = (st && st.hints) || 0;
  const renderHints = () => {
    UI.clear(hintBox);
    hints.slice(0, shown).forEach((t, i) => hintBox.appendChild(h('div.hint.md', { html: UI.md(`**Indice ${i + 1}/${hints.length} :** ` + t) })));
    if (shown < hints.length) hintBox.appendChild(h('button.btn', { onclick: () => { shown++; const e = S.state.ex[ex.id] || (S.state.ex[ex.id] = { tries: 0, best: 0, hints: 0, t: 0 }); e.hints = Math.max(e.hints || 0, shown); S.changed(); renderHints(); } }, UI.icon('bulb'), shown ? 'Indice suivant' : 'Un indice ?'));
    else {
      const cbox = h('div.claude-box');
      cbox.appendChild(h('button.btn', { onclick: () => UI.claudeHelp(cbox, { id: ex.id, lang: 'asm', title: ex.title, statement: ex.q, code: ws.code, feedback }) }, UI.icon('spark'), 'Demander à Claude'));
      hintBox.appendChild(cbox); const s = solution(); if (s) hintBox.appendChild(s);
    }
  };
  renderHints();
  if (!(ctx && ctx.noHints)) left.appendChild(hintBox);
  const check = () => {
    if (locked) { locked = false; ws.runBtn.style.display = ws.tabs.steps.b.style.display = ''; ws.ed.o.onRun = () => ws.run(); label.textContent = 'Vérifier'; }
    ws.tab('tests'); setTimeout(() => ws.reveal(), 0);
    const el = UI.clear(ws.testsEl), g = UI.gradeAsm(ex, ws.code);
    ws.ed.mark(g.b.ok ? [] : g.b.errors.map((e) => [e.line, 'error']));
    if (!g.b.ok) {
      feedback = g.b.text;
      el.appendChild(h('div.fb-ko', 'Le programme ne s\'assemble pas. Commence par la première erreur :'));
      el.appendChild(h('div.asm-errs', g.b.errors.map(errLine)));
      S.record(ex.id, 0, ex.skills || [], { kind: 'code', code: ws.code, hints: shown });
      return;
    }
    const { res, pass, total, reqFails, allOk } = g;
    const score = (total ? pass / total : 1) * (reqFails.length ? 0.7 : 1) * (shown ? Math.max(0.6, 1 - 0.1 * shown) : 1);
    el.appendChild(h('div.fb-' + (allOk ? 'ok' : 'ko'), allOk ? `Bravo, tous les tests passent (${pass}/${total}) !` : `${pass} test${pass > 1 ? 's' : ''} sur ${total} réussi${pass > 1 ? 's' : ''}.`));
    for (const m of reqFails) el.appendChild(h('div.fb-ko.md', { html: UI.md(m) }));
    el.appendChild(UI.asmTests(res));
    feedback = res.map((x, i) => `Test ${i + 1} ${x.ok ? 'OK' : 'ÉCHEC'} — entrée ${JSON.stringify(x.t.stdin || '')} — obtenu ${JSON.stringify(x.got)}${x.t.out !== undefined ? ' — attendu ' + JSON.stringify(x.t.out) : ''}${x.issues.length ? ' — ' + x.issues.join(' ') : ''}`).concat(reqFails).join('\n');
    S.record(ex.id, allOk ? score : Math.min(score, 0.7), ex.skills || [], { kind: paper ? 'paper' : 'code', code: ws.code, hints: shown, validated: allOk });
    if (allOk && shown) el.appendChild(h('p.muted', `Exercice validé. Tu as lu ${shown} indice${shown > 1 ? 's' : ''} : ta maîtrise de la notion augmente un peu moins que sans aide, rien de plus.`));
    if (allOk) {
      if (ex.after) el.appendChild(h('div.md', { html: UI.md(ex.after) }));
      const s = solution(); if (s) { s.firstChild.textContent = 'Comparer avec une solution type'; el.appendChild(s); }
      el.appendChild(h('div.ex-foot', h('button.btn.btn-primary', { onclick: () => done(true) }, 'Exercice suivant', UI.icon('next'))));
    }
  };
  ws.actions.appendChild(h('button.btn.btn-primary', { onclick: check }, UI.icon('check'), label));
  ws.actions.appendChild(h('button.btn.btn-icon', { title: 'Revenir au code de départ', onclick: () => { UI.confirmBox(ws.el, 'Effacer ton code et revenir au code de départ ?', () => { ws.code = ex.starter || ''; S.saveCode(ex.id, ws.code); }); } }, UI.icon('reset')));
  return h('div.ex-code', h('div.ex-split', left, ws.el));
};
// le détail des tests (exercice et examen)
UI.asmTests = (res) => h('div', res.map((x, i) => h('details.test' + (x.ok ? '.ok' : '.ko'), !x.ok && !res.slice(0, i).some((y) => !y.ok) ? { open: true } : null,
  h('summary', h('span.test-dot'), `Test ${i + 1}${x.t.name ? ' — ' + x.t.name : ''}`, x.ok ? '' : ' : échec'),
  x.t.stdin ? h('div.test-l', 'Tapé au clavier : ', h('code', x.t.stdin.replace(/\n(?=.)/g, '⏎ '))) : '', x.t.note ? h('div.test-l', x.t.note) : '',
  x.issues.map((m) => h('div.fb-ko', { html: inline(m) })),
  h('div.test-cols', h('div', h('div.test-l', 'Affiché'), h('pre.code.plain', x.got || '(rien)')), x.t.out !== undefined ? h('div', h('div.test-l', 'Attendu'), h('pre.code.plain', x.t.out)) : x.t.want ? h('div', h('div.test-l', 'Attendu'), h('div.md', { html: UI.md(x.t.want) })) : ''))));
})(typeof globalThis !== 'undefined' ? globalThis : this);
