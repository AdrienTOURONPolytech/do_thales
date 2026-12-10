/* Révisions C : les différents types d'exercices.
   lesson (leçon + code annoté mot par mot), qcm, predict (prédire la sortie), lines (écrire ligne par ligne),
   code (programme complet testé, ou chasse au bug), shell (terminal : gcc, ./a.out, echo $?). */
(function (G) {
'use strict';
const UI = G.UI, CC = G.CC;
const h = UI.h;
const Store = () => UI.Store;

/* ---------- espace de travail : éditeur + terminal + mémoire ---------- */
class Workspace {
  // opts : {file, code, onChange, paper, runCmd, extraFiles, showMemory, onEvent}
  constructor(opts) {
    this.o = opts || {};
    this.file = this.o.file || 'main.c';
    this.main = this.file;            // fichier principal (celui qui est sauvegardé et compilé par « Exécuter »)
    this.fs = this.o.fs || new Map();
    if (this.o.extraFiles) for (const [n, t] of Object.entries(this.o.extraFiles)) this.fs.set(n, { text: t, mtime: UI.tick() });
    this.ed = new UI.Editor({ value: this.o.code || '', paper: this.o.paper, minLines: 8, onChange: (v) => { this.saveFile(this.file, v); if (this.file === this.main && this.o.onChange) this.o.onChange(v); }, onRun: () => this.run() });
    this.ed.realTab = /akefile$/.test(this.file);
    if (!/\.[ch]$/.test(this.file)) { this.ed.plain = true; this.ed.render(); }
    this.saveFile(this.file, this.ed.value);
    this.shell = new UI.Shell({ fs: this.fs, trace: true, onEvent: (ev) => this.onShell(ev), onFsChange: () => this.renderFiles() });
    this.mem = new UI.MemView();
    this.tabs = {};
    const tabBar = h('div.ws-tabs');
    const panes = h('div.ws-panes');
    const mk = (id, label, icon, el) => {
      const b = h('button.ws-tab', { onclick: () => this.tab(id) }, UI.icon(icon), label);
      tabBar.appendChild(b);
      const p = h('div.ws-pane', el);
      panes.appendChild(p);
      this.tabs[id] = { b, p };
    };
    mk('term', 'Terminal', 'terminal', this.shell.el);
    if (this.o.showMemory !== false) mk('mem', 'Mémoire pas à pas', 'memory', this.mem.el);
    if (this.o.tests) { this.testsEl = h('div.ws-tests', h('p.mv-empty', 'Clique sur « Vérifier » pour lancer les tests.')); mk('tests', 'Tests', 'check', this.testsEl); }
    this.runBtn = h('button.btn.btn-primary', { onclick: () => this.run(), title: 'Compiler puis exécuter (Ctrl+Entrée)' }, UI.icon('play'), 'Exécuter');
    this.actions = h('div.ws-actions', this.runBtn);
    this.fileBar = h('div.ws-files');
    this.edHead = h('div.ws-edhead', this.fileBar, this.actions);
    this.renderFiles();
    this.el = h('div.workspace', h('div.ws-editor', this.edHead, this.ed.el), h('div.ws-bottom', tabBar, panes));
    this.tab('term');
    this.mem.render();
    this.el.addEventListener('keydown', (e) => { if (this.cur === 'mem' && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'INPUT') this.mem.key(e); });
  }
  tab(id) {
    this.cur = id;
    for (const [k, t] of Object.entries(this.tabs)) { t.b.classList.toggle('on', k === id); t.p.style.display = k === id ? '' : 'none'; }
  }
  // enregistre un fichier texte (la date de modification ne change que si le contenu change : utile pour make)
  saveFile(name, text) {
    const old = this.fs.get(name);
    if (!old || old.text !== text) this.fs.set(name, { text, mtime: UI.tick() });
  }
  // onglets des fichiers modifiables (seulement s'il y en a plusieurs : .c, .h, Makefile, fichiers texte)
  renderFiles() {
    if (!this.fileBar) return;
    UI.clear(this.fileBar);
    const names = this.o.multi ? [...this.fs.keys()].filter((n) => { const x = this.fs.get(n); return x && !x.exe && !x.obj && /(\.(c|h|txt|in)|^[Mm]akefile)$/.test(n); }).sort((a, b) => (a === this.main ? -1 : b === this.main ? 1 : a.localeCompare(b))) : [this.file];
    if (!names.includes(this.file)) names.unshift(this.file);
    for (const n of names) this.fileBar.appendChild(h('button.ws-file' + (n === this.file ? '.on' : ''), { onclick: () => this.switchTo(n), title: names.length > 1 ? 'Modifier ' + n : null }, n));
  }
  switchTo(name) {
    if (name === this.file || !this.fs.has(name)) return;
    this.saveFile(this.file, this.ed.value);
    this.file = name;
    this.ed.realTab = /akefile$/.test(name);
    this.ed.plain = !/\.[ch]$/.test(name);
    this.ed.value = this.fs.get(name).text || '';
    this.ed.mark([]);
    this.renderFiles();
  }
  get code() { return this.file === this.main ? this.ed.value : (this.fs.get(this.main) || { text: '' }).text; }
  set code(v) { if (this.file !== this.main) this.switchTo(this.main); this.ed.value = v; this.saveFile(this.main, v); }
  run() {
    if (this.shell.prog) this.shell.interrupt();
    this.saveFile(this.file, this.ed.value);
    const out = this.main.replace(/\.c$/, '');
    this.tab('term');
    this.shell.exec(this.o.runCmd || `gcc -Wall -Wextra ${this.main} -o ${out} -lm && ./${out}`);
  }
  onShell(ev) {
    if (ev.type === 'gcc') {
      const marks = [];
      for (const d of ev.build.diags || []) if (d.file === this.file && (d.sev === 'error' || d.sev === 'warning')) marks.push([d.line, d.sev === 'error' ? 'error' : 'warning']);
      this.ed.mark(marks);
    }
    if (ev.type === 'run' && ev.result) {
      this.lastRun = ev.result;
      this.mem.show(ev.result, this.fs.get(this.file) ? this.fs.get(this.file).text : '');
    }
    if (this.o.onEvent) this.o.onEvent(ev);
  }
}
UI.Workspace = Workspace;

/* ---------- demander à Claude (en dernier recours, après les indices) ---------- */
UI.claudeHelp = async function (box, ctx) {
  let sample = null;
  try { sample = G.claude && G.claude.use ? await G.claude.use('sample') : null; } catch (e) { sample = null; }
  if (!sample) { box.appendChild(h('p.muted', 'L\'aide de Claude n\'est disponible que dans la version du site ouverte sur claude.ai.')); return; }
  const out = h('div.claude-answer', h('p.muted', 'Claude réfléchit…'));
  box.appendChild(out);
  const prompt = `Tu es un tuteur de programmation C, patient et précis, pour un étudiant francophone de licence qui révise un examen sur papier (cours de C de 3e année : gcc, types, pointeurs, tableaux, chaînes, malloc, structures, fichiers, Makefile).
Tutoie l'étudiant. Réponds en français, en 200 mots maximum, en texte simple (tu peux utiliser **gras** et \`code\`).
Règle importante : NE DONNE PAS la solution complète ni le programme corrigé en entier. Explique ce qui ne va pas, pourquoi, et donne un indice concret pour la prochaine étape (au plus une ou deux lignes de code d'exemple). Si le code est correct, dis-le et explique pourquoi.

Exercice : ${ctx.title}
Énoncé :
${ctx.statement}

Code actuel de l'étudiant :
\`\`\`c
${ctx.code || '(vide)'}
\`\`\`

Messages du compilateur et résultats des tests :
${ctx.feedback || '(aucun)'}

Question de l'étudiant : ${ctx.question || 'Je suis bloqué, peux-tu m\'aider ?'}`;
  try {
    const r = await sample(prompt, { cache: false, onText: ({ text }) => { out.innerHTML = UI.md(text); } });
    out.innerHTML = UI.md(r.text);
  } catch (e) {
    out.textContent = e && e.code === 'rate_limited' ? 'Trop de demandes pour l\'instant : réessaie dans un moment.' : e && e.code === 'not_granted' ? 'L\'aide de Claude n\'est pas autorisée sur cette page.' : 'Claude n\'a pas pu répondre (' + ((e && e.message) || e) + ').';
  }
};

/* ---------- normalisation d'une ligne de code (espaces non significatifs) ---------- */
function canon(s) {
  let out = '';
  s = s.replace(/\/\/.*$/, '').trim();
  let q = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { out += c; if (c === '\\') { out += s[++i] || ''; } else if (c === q) q = null; continue; }
    if (c === '"' || c === "'") { q = c; out += c; continue; }
    if (/\s/.test(c)) {
      const prev = out[out.length - 1] || '', next = s.slice(i).trimStart()[0] || '';
      if (/\w/.test(prev) && /\w/.test(next) && out[out.length - 1] !== ' ') out += ' ';
      continue;
    }
    out += c;
  }
  return out;
}
UI.canonLine = canon;

/* ---------- rendu de chaque type ---------- */
const R = UI.Ex = {};

R.lesson = function (ex, done) {
  const el = h('div.ex-lesson');
  el.appendChild(h('div.md', { html: UI.md(ex.body || '') }));
  if (ex.annot) el.appendChild(annotated(ex.annot));
  if (ex.after) el.appendChild(h('div.md', { html: UI.md(ex.after) }));
  el.appendChild(h('div.ex-foot',
    ex.tryCode && UI.openSandbox ? h('button.btn', { onclick: () => UI.openSandbox(ex.tryCode) }, UI.icon('code'), 'Essayer ce code dans le bac à sable') : '',
    h('button.btn.btn-primary', { onclick: () => { Store().record(ex.id, 1, ex.skills || [], { kind: 'lesson' }); done(true); } }, UI.icon('check'), 'J\'ai compris, on continue')));
  return el;
};

/* code annoté : chaque ligne se déplie, chaque mot est expliqué */
function annotated(annot) {
  const box = h('div.annot');
  const detail = h('div.annot-detail');
  const lines = [];
  annot.forEach((ln, i) => {
    const row = h('button.annot-line', { onclick: () => sel(i) }, h('span.cv-n', String(i + 1)), h('span.cv-c', { html: UI.highlightC(ln.code) || ' ' }));
    if (!ln.expl && !ln.words) row.classList.add('annot-blank');
    lines.push(row);
  });
  const sel = (i) => {
    lines.forEach((r, j) => r.classList.toggle('on', i === j));
    const ln = annot[i];
    UI.clear(detail);
    detail.appendChild(h('div.annot-code', { html: UI.highlightC(ln.code) || '(ligne vide)' }));
    if (ln.expl) detail.appendChild(h('div.md', { html: UI.md(ln.expl) }));
    if (ln.words && ln.words.length) {
      const tbl = h('div.annot-words');
      for (const [w, d] of ln.words) tbl.appendChild(h('div.annot-word', h('code', w), h('div.md', { html: UI.md(d) })));
      detail.appendChild(h('div.annot-sub', 'Mot par mot'));
      detail.appendChild(tbl);
    }
    const nav = h('div.annot-nav',
      i > 0 ? h('button.btn', { onclick: () => sel(i - 1) }, UI.icon('prev'), 'Ligne précédente') : '',
      i < annot.length - 1 ? h('button.btn', { onclick: () => sel(i + 1) }, 'Ligne suivante', UI.icon('next')) : '');
    detail.appendChild(nav);
  };
  box.appendChild(h('div.annot-hint', 'Clique sur une ligne pour voir son explication, mot par mot.'));
  box.appendChild(h('div.annot-grid', h('div.annot-lines', lines), detail));
  setTimeout(() => sel(0), 0);
  return box;
}
UI.annotated = annotated;

R.qcm = function (ex, done) {
  const el = h('div.ex-qcm');
  el.appendChild(h('div.md', { html: UI.md(ex.q) }));
  if (ex.code) el.appendChild(UI.codeView(ex.code));
  const multi = ex.choices.filter((c) => c.ok).length > 1;
  if (multi) el.appendChild(h('p.muted', 'Plusieurs réponses possibles.'));
  const picks = new Set();
  let answered = false;
  const list = h('div.qcm-list');
  const btns = ex.choices.map((c, i) => {
    const b = h('button.qcm-choice', { onclick: () => {
      if (answered) return;
      if (multi) { if (picks.has(i)) picks.delete(i); else picks.add(i); b.classList.toggle('on'); } else { picks.clear(); picks.add(i); validate(); }
    } }, h('span.qcm-letter', String.fromCharCode(65 + i)), h('span.qcm-t', { html: UI.md(c.t).replace(/^<p>|<\/p>$/g, '') }));
    list.appendChild(b);
    return b;
  });
  el.appendChild(list);
  const fb = h('div.ex-feedback');
  const validate = () => {
    answered = true;
    let ok = true;
    ex.choices.forEach((c, i) => {
      const b = btns[i];
      const chosen = picks.has(i);
      if (c.ok) b.classList.add('good'); else if (chosen) b.classList.add('bad');
      if (chosen !== !!c.ok) ok = false;
      if (c.why && (chosen || c.ok)) b.appendChild(h('div.qcm-why', { html: UI.md(c.why) }));
    });
    fb.appendChild(h('div.fb-' + (ok ? 'ok' : 'ko'), ok ? 'Bonne réponse !' : 'Pas tout à fait : lis les explications sous les réponses.'));
    if (ex.expl) fb.appendChild(h('div.md', { html: UI.md(ex.expl) }));
    Store().record(ex.id, ok ? 1 : 0, ex.skills || [], { kind: 'qcm' });
    fb.appendChild(h('div.ex-foot', h('button.btn', { onclick: () => done(false, true) }, UI.icon('reset'), 'Recommencer'), h('button.btn.btn-primary', { onclick: () => done(ok) }, 'Continuer', UI.icon('next'))));
  };
  if (multi) el.appendChild(h('div.ex-foot', h('button.btn.btn-primary', { onclick: () => { if (!answered && picks.size) validate(); } }, 'Valider')));
  el.appendChild(fb);
  return el;
};

R.predict = function (ex, done) {
  const el = h('div.ex-predict');
  el.appendChild(h('div.md', { html: UI.md(ex.q || 'Qu\'affiche ce programme ? Écris exactement ce qui apparaît dans le terminal.') }));
  el.appendChild(UI.codeView(ex.code));
  if (ex.args) el.appendChild(h('p.muted', 'Le programme est lancé avec : ', h('code', ['./main'].concat(ex.args).join(' '))));
  if (ex.files) for (const [n, t] of Object.entries(ex.files)) el.appendChild(h('div', h('p.muted', 'Contenu du fichier ', h('code', n), ' :'), h('pre.code.plain', t)));
  if (ex.stdin) el.appendChild(h('p.muted', 'L\'utilisateur tape au clavier : ', h('code', ex.stdin.replace(/\n/g, '⏎ '))));
  const ta = h('textarea.predict-in', { rows: Math.max(3, (ex.rows || 4)), spellcheck: 'false', placeholder: 'Ce qui s\'affiche, ligne par ligne…' });
  el.appendChild(ta);
  const fb = h('div.ex-feedback');
  const mem = new UI.MemView();
  const check = () => {
    UI.clear(fb);
    const r = CC.exec([{ name: 'main.c', src: ex.code }], { stdin: ex.stdin || '', stdinClosed: true, seed: 7, trace: true, echoInput: false, Wall: true, args: ex.args || [], progName: './main', files: ex.files ? Object.entries(ex.files).map(([name, data]) => ({ name, data })) : [] });
    if (!r.run) { fb.appendChild(h('pre.code.plain', r.build.text)); return; }
    let truth = r.run.stdout;
    if (r.run.shell) truth += (truth && !truth.endsWith('\n') ? '\n' : '') + r.run.shell;
    const want = UI.normOut(truth), got = UI.normOut(ta.value);
    const ok = want === got;
    const wl = want.split('\n'), gl = got.split('\n');
    let same = 0;
    for (let i = 0; i < wl.length; i++) if (wl[i] === gl[i]) same++;
    const score = ok ? 1 : same / Math.max(wl.length, gl.length) * 0.5;
    fb.appendChild(h('div.fb-' + (ok ? 'ok' : 'ko'), ok ? 'Exact ! C\'est bien ce que le programme affiche.' : 'Ce n\'est pas exactement ça. Compare ligne par ligne :'));
    if (!ok) {
      const cmp = h('div.cmp');
      for (let i = 0; i < Math.max(wl.length, gl.length); i++) {
        cmp.appendChild(h('div.cmp-row' + (wl[i] === gl[i] ? '.same' : '.diff'), h('span.cmp-n', String(i + 1)), h('code.cmp-got', gl[i] === undefined ? '(rien)' : (gl[i] || ' ')), h('code.cmp-want', wl[i] === undefined ? '(rien)' : (wl[i] || ' '))));
      }
      fb.appendChild(h('div.cmp-head', h('span', ''), h('span', 'Ta réponse'), h('span', 'Sortie réelle')));
      fb.appendChild(cmp);
    }
    if (ex.expl) fb.appendChild(h('div.md', { html: UI.md(ex.expl) }));
    fb.appendChild(h('details.mem-details', h('summary', 'Voir l\'exécution instruction par instruction (mémoire)'), mem.el));
    mem.show(r.run, ex.code);
    Store().record(ex.id, score, ex.skills || [], { kind: 'predict' });
    fb.appendChild(h('div.ex-foot', h('button.btn', { onclick: () => done(false, true) }, UI.icon('reset'), 'Recommencer'),
      UI.openSandbox ? h('button.btn', { onclick: () => UI.openSandbox(ex.code) }, UI.icon('code'), 'Modifier ce code') : '',
      h('button.btn.btn-primary', { onclick: () => done(ok) }, 'Continuer', UI.icon('next'))));
  };
  el.appendChild(h('div.ex-foot', h('button.btn.btn-primary', { onclick: check }, 'Vérifier ma réponse')));
  el.appendChild(fb);
  return el;
};

/* écrire un programme ligne par ligne, avec explication après chaque ligne */
R.lines = function (ex, done) {
  const el = h('div.ex-lines');
  if (ex.intro) el.appendChild(h('div.md', { html: UI.md(ex.intro) }));
  const written = h('div.lines-code');
  const area = h('div.lines-step');
  el.appendChild(written);
  el.appendChild(area);
  let k = 0, errors = 0, stepErr = 0;
  const lines = [];
  const showCode = () => {
    UI.clear(written);
    if (!lines.length) written.appendChild(h('p.muted', 'Ton programme apparaîtra ici, ligne après ligne.'));
    else written.appendChild(UI.codeView(lines.join('\n')));
  };
  const step = () => {
    UI.clear(area);
    showCode();
    if (k >= ex.steps.length) {
      const score = Math.max(0.5, 1 - errors * 0.05);
      Store().record(ex.id, score, ex.skills || [], { kind: 'lines' });
      area.appendChild(h('div.fb-ok', 'Programme terminé !'));
      if (ex.final) area.appendChild(h('div.md', { html: UI.md(ex.final) }));
      if (ex.runnable !== false) {
        const prog = lines.join('\n');
        const r = CC.exec([{ name: 'main.c', src: prog }], { stdin: ex.stdin || '', stdinClosed: true, seed: 3, echoInput: true, Wall: true });
        if (r.run) area.appendChild(h('div.md', h('p', 'Et voici ce qu\'il affiche quand on le compile et qu\'on l\'exécute :'), h('pre.code.plain.term', (r.run.terminal || '') + (r.run.shell ? r.run.shell + '\n' : ''))));
      }
      area.appendChild(h('div.ex-foot', h('button.btn', { onclick: () => done(false, true) }, UI.icon('reset'), 'Recommencer'), h('button.btn.btn-primary', { onclick: () => done(true) }, 'Continuer', UI.icon('next'))));
      return;
    }
    const st = ex.steps[k];
    stepErr = 0;
    area.appendChild(h('div.lines-n', `Ligne ${k + 1} sur ${ex.steps.length}`));
    area.appendChild(h('div.md', { html: UI.md(st.ask) }));
    const inp = h('input.lines-in', { type: 'text', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', placeholder: 'Tape la ligne puis Entrée', 'aria-label': 'Ligne de code' });
    const fb = h('div.lines-fb');
    const hintBox = h('div.lines-hint');
    const validate = () => {
      const v = inp.value;
      const c = canon(v);
      const ok = (st.expect || []).some((e) => canon(e) === c) || (st.re && new RegExp(st.re).test(v.trim()));
      UI.clear(fb);
      if (ok) {
        lines.push((st.indent || '') + (st.show ? st.show : v.trim()));
        k++;
        const ok2 = h('div.lines-done', h('div.fb-ok', 'Correct.'), st.expl ? h('div.md', { html: UI.md(st.expl) }) : '', h('div.ex-foot', h('button.btn.btn-primary', { onclick: step }, 'Ligne suivante', UI.icon('next'))));
        UI.clear(area);
        showCode();
        area.appendChild(ok2);
        ok2.querySelector('button').focus();
        return;
      }
      errors++; stepErr++;
      let msg = 'Pas encore. ';
      for (const m of st.mistakes || []) if (new RegExp(m[0]).test(v)) { msg = m[1]; break; }
      if (msg === 'Pas encore. ') {
        if (st.expect && st.expect[0] && /;\s*$/.test(st.expect[0]) && !/;\s*$/.test(v)) msg = 'Il manque quelque chose à la fin : en C, une instruction se termine par un point-virgule « ; ».';
        else if ((v.match(/\(/g) || []).length !== (v.match(/\)/g) || []).length) msg = 'Les parenthèses ne sont pas équilibrées : chaque « ( » doit avoir son « ) ».';
        else if ((v.match(/"/g) || []).length % 2) msg = 'Il manque un guillemet " : une chaîne de caractères commence ET se termine par ".';
        else msg += 'Relis la consigne attentivement.';
      }
      fb.appendChild(h('div.fb-ko', msg));
      if (stepErr >= 2 && st.hint) { UI.clear(hintBox); hintBox.appendChild(h('div.md.hint', { html: UI.md('**Indice :** ' + st.hint) })); }
      if (stepErr >= 4) { UI.clear(hintBox); hintBox.appendChild(h('div.md.hint', { html: UI.md('**La ligne attendue :** `' + (st.show || st.expect[0]) + '` — recopie-la pour continuer, puis relis l\'explication.') })); }
    };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); validate(); } });
    area.appendChild(h('div.lines-row', inp, h('button.btn.btn-primary', { onclick: validate }, 'Valider')));
    area.appendChild(fb);
    area.appendChild(hintBox);
    setTimeout(() => inp.focus({ preventScroll: true }), 0);
  };
  step();
  return el;
};

/* erreurs mémoire d'une exécution, au format d'un rapport valgrind simplifié :
   accès invalides (hors bloc, après free, valeur non initialisée) et blocs du tas jamais libérés */
UI.memProblems = function (r) {
  const out = [];
  const what = { uninit: 'valeur non initialisée utilisée', oob: 'accès en dehors d\'un bloc', uaf: 'accès à un bloc déjà libéré (free)', wild: 'accès à une adresse invalide', scope: 'accès à une variable qui n\'existe plus', dangling: 'accès à une variable qui n\'existe plus' };
  for (const e of (r.events || []).filter((x) => x.kind !== 'ub').slice(0, 6)) {
    const line = e.site && e.site.loc ? e.site.loc.line : '?';
    out.push(`ligne ${line} : Invalid ${e.kind === 'uninit' ? 'use' : e.write ? 'write' : 'read'}${e.size ? ' of size ' + e.size : ''} — ${what[e.kind] || e.kind}`);
  }
  for (const b of ((r.leaks && r.leaks.blocks) || []).filter((x) => !x.lib).slice(0, 6)) {
    const line = b.allocSite && b.allocSite.loc ? b.allocSite.loc.line : '?';
    out.push(`fuite : ${b.size} octets alloués par ${b.how || 'malloc'} (ligne ${line}) jamais libérés (free)`);
  }
  return out;
};

/* programme complet (ou chasse au bug) vérifié par des tests */
R.code = function (ex, done, ctx) {
  const st = Store().state.ex[ex.id];
  const saved = st && st.code;
  const el = h('div.ex-code');
  const left = h('div.ex-statement', h('div.md', { html: UI.md(ex.q) }));
  if (ex.example) left.appendChild(h('div.md', { html: UI.md('**Exemple d\'exécution :**\n```term\n' + ex.example + '\n```') }));
  const file = ex.file || 'main.c';
  // ex.run : commande d'exécution (ex. « ./main kayak » ou « ./main < mots.txt »), après la compilation
  const runCmd = ex.run ? `gcc -Wall -Wextra ${file} -o ${file.replace(/\.c$/, '')} -lm && ${ex.run}` : undefined;
  const ws = new Workspace({ file, code: saved != null ? saved : (ex.starter || ''), tests: true, extraFiles: ex.files, runCmd, onChange: (v) => Store().saveCode(ex.id, v), paper: ctx && ctx.paper });
  if (ex.run) ws.runBtn.title = 'Compiler puis lancer : ' + ex.run + ' (Ctrl+Entrée)';
  const checkBtn = h('button.btn.btn-primary', { onclick: () => check() }, UI.icon('check'), 'Vérifier');
  ws.actions.appendChild(checkBtn);
  ws.actions.appendChild(h('button.btn.btn-icon', { title: 'Revenir au code de départ', onclick: () => { if (confirmBox(ws.el, 'Effacer ton code et revenir au code de départ ?', () => { ws.code = ex.starter || ''; Store().saveCode(ex.id, ws.code); })) { /* rien */ } } }, UI.icon('reset')));
  // indices progressifs
  const hints = ex.hints || [];
  let shown = (st && st.hints) || 0;
  const hintBox = h('div.hints');
  const renderHints = () => {
    UI.clear(hintBox);
    hints.slice(0, shown).forEach((t, i) => hintBox.appendChild(h('div.hint.md', { html: UI.md(`**Indice ${i + 1}/${hints.length} :** ` + t) })));
    if (shown < hints.length) hintBox.appendChild(h('button.btn', { onclick: () => { shown++; const e = Store().state.ex[ex.id] || (Store().state.ex[ex.id] = { tries: 0, best: 0, hints: 0 }); e.hints = Math.max(e.hints || 0, shown); Store().changed(); renderHints(); } }, UI.icon('bulb'), shown ? 'Indice suivant' : 'Un indice ?'));
    else {
      const cbox = h('div.claude-box');
      cbox.appendChild(h('button.btn', { onclick: () => UI.claudeHelp(cbox, { title: ex.title, statement: ex.q, code: ws.code, feedback: lastFeedback }) }, UI.icon('spark'), 'Demander à Claude'));
      hintBox.appendChild(cbox);
      if (ex.solution) hintBox.appendChild(h('details.solution', h('summary', 'Voir une solution'), UI.codeView(ex.solution), ex.solExpl ? h('div.md', { html: UI.md(ex.solExpl) }) : ''));
    }
  };
  renderHints();
  left.appendChild(hintBox);
  el.appendChild(h('div.ex-split', left, ws.el));
  let lastFeedback = '';
  const check = () => {
    ws.tab('tests');
    UI.clear(ws.testsEl);
    const files = [{ name: ws.file, src: ws.code }];
    const b = CC.build(files, { Wall: true, Wextra: true, lm: true });
    lastFeedback = b.text || '';
    const res = [];
    if (!b.ok) {
      ws.testsEl.appendChild(h('div.fb-ko', 'Le programme ne compile pas. Lis le message de gcc ci-dessous (la première erreur est la plus importante).'));
      ws.testsEl.appendChild(h('pre.code.plain', b.text));
      Store().record(ex.id, 0, ex.skills || [], { kind: 'code', code: ws.code, hints: shown });
      return;
    }
    const warns = b.diags.filter((d) => d.sev === 'warning');
    let pass = 0;
    const tests = ex.tests || [];
    for (const t of tests) {
      const r = CC.run(b.prog, { stdin: t.stdin || '', stdinClosed: true, args: t.args || [], seed: 11, echoInput: false, tty: false, maxSteps: 3e6, files: t.files ? Object.entries(t.files).map(([name, data]) => ({ name, data })) : [] });
      let got = r.stdout;
      let ok;
      if (t.out !== undefined) ok = UI.normOut(got) === UI.normOut(t.out);
      else if (t.outRe) ok = new RegExp(t.outRe).test(got);
      else ok = true;
      if (t.code !== undefined && r.exitCode !== t.code) ok = false;
      if (r.signal || r.timeout) ok = false;
      // t.outFiles : contenu attendu des fichiers écrits par le programme
      const fileErr = [];
      for (const [n, want] of Object.entries(t.outFiles || {})) {
        const f = r.files && r.files.get(n);
        const txt = f ? CC.decodeUtf8(f.data) : null;
        if (txt === null) fileErr.push(`Le fichier ${n} n'a pas été créé.`);
        else if (UI.normOut(txt) !== UI.normOut(want)) fileErr.push(`Contenu de ${n} :\n${txt}\n— attendu :\n${want}`);
      }
      if (fileErr.length) ok = false;
      // ex.memcheck : comme valgrind, aucun accès invalide ni fuite mémoire n'est toléré
      const mem = ex.memcheck ? UI.memProblems(r) : [];
      if (mem.length) ok = false;
      if (ok) pass++;
      res.push({ t, r, ok, got, mem, fileErr });
    }
    // exigences sur le code (ex. utiliser une fonction)
    const reqFails = [];
    for (const m of ex.must || []) if (!new RegExp(m[0], 'm').test(ws.code)) reqFails.push(m[1]);
    const total = tests.length;
    const allOk = pass === total && !reqFails.length && !(ex.noWarnings && warns.length);
    const score = (total ? pass / total : 1) * (reqFails.length ? 0.7 : 1) * (ex.noWarnings && warns.length ? 0.8 : 1) * (shown ? Math.max(0.6, 1 - 0.1 * shown) : 1);
    ws.testsEl.appendChild(h('div.fb-' + (allOk ? 'ok' : 'ko'), allOk ? `Bravo, tous les tests passent (${pass}/${total}) !` : `${pass} test${pass > 1 ? 's' : ''} sur ${total} réussi${pass > 1 ? 's' : ''}.`));
    if (warns.length) ws.testsEl.appendChild(h('div.fb-warn', `gcc affiche ${warns.length} avertissement${warns.length > 1 ? 's' : ''} : lis-le${warns.length > 1 ? 's' : ''} (terminal), un avertissement cache souvent un vrai bug.`));
    for (const m of reqFails) ws.testsEl.appendChild(h('div.fb-ko', m));
    res.forEach((x, i) => {
      const row = h('details.test' + (x.ok ? '.ok' : '.ko'), !x.ok && !res.slice(0, i).some((y) => !y.ok) ? { open: true } : null,
        h('summary', h('span.test-dot'), `Test ${i + 1}${x.t.name ? ' — ' + x.t.name : ''}`, x.ok ? '' : ' : échec'));
      if (x.t.stdin) row.appendChild(h('div.test-l', 'Entrée tapée : ', h('code', x.t.stdin.replace(/\n/g, '⏎ '))));
      if (x.t.files) row.appendChild(h('div.test-l', 'Fichiers fournis : ', h('code', Object.keys(x.t.files).join(', '))));
      if (x.t.args && x.t.args.length) row.appendChild(h('div.test-l', 'Arguments : ', h('code', x.t.args.join(' '))));
      row.appendChild(h('div.test-cols', h('div', h('div.test-l', 'Sortie obtenue'), h('pre.code.plain', (x.got || '') + (x.r.shell ? '\n' + x.r.shell : '') + (x.r.timeout ? '\n[arrêté : trop long, boucle infinie ?]' : ''))),
        x.t.out !== undefined ? h('div', h('div.test-l', 'Sortie attendue'), h('pre.code.plain', x.t.out)) : ''));
      if (x.fileErr && x.fileErr.length) row.appendChild(h('div.test-mem', h('div.test-l', 'Fichiers écrits :'), h('pre.code.plain', x.fileErr.join('\n\n'))));
      if (x.mem && x.mem.length) row.appendChild(h('div.test-mem', h('div.test-l', 'Problèmes mémoire (comme valgrind ./programme) :'), h('pre.code.plain', x.mem.join('\n'))));
      ws.testsEl.appendChild(row);
    });
    lastFeedback = (b.text || '') + '\n' + res.map((x, i) => `Test ${i + 1} ${x.ok ? 'OK' : 'ÉCHEC'} — entrée ${JSON.stringify(x.t.stdin || '')} — obtenu ${JSON.stringify(x.got)}${x.t.out !== undefined ? ' — attendu ' + JSON.stringify(x.t.out) : ''}${x.mem && x.mem.length ? ' — mémoire : ' + x.mem.join(' ; ') : ''}`).join('\n') + (reqFails.length ? '\n' + reqFails.join('\n') : '');
    Store().record(ex.id, allOk ? score : Math.min(score, 0.7), ex.skills || [], { kind: 'code', code: ws.code, hints: shown });
    if (allOk) {
      const foot = h('div.ex-foot', h('button.btn.btn-primary', { onclick: () => done(true) }, 'Exercice suivant', UI.icon('next')));
      if (ex.after) ws.testsEl.appendChild(h('div.md', { html: UI.md(ex.after) }));
      if (ex.solution) ws.testsEl.appendChild(h('details.solution', h('summary', 'Comparer avec la solution du prof / une solution type'), UI.codeView(ex.solution), ex.solExpl ? h('div.md', { html: UI.md(ex.solExpl) }) : ''));
      ws.testsEl.appendChild(foot);
    }
  };
  return el;
};

/* exercice dans le terminal : objectifs à atteindre en tapant des commandes */
R.shell = function (ex, done) {
  const el = h('div.ex-shell');
  const left = h('div.ex-statement', h('div.md', { html: UI.md(ex.q) }));
  const goals = ex.goals.map((g) => ({ g, ok: false, el: h('li.goal', h('span.goal-box'), h('span', { html: UI.md(g.text).replace(/^<p>|<\/p>$/g, '') })) }));
  left.appendChild(h('div.goals-t', 'Objectifs'));
  left.appendChild(h('ul.goals', goals.map((x) => x.el)));
  const fin = h('div');
  left.appendChild(fin);
  const st = Store().state.ex[ex.id];
  const fs = new Map();
  for (const [n, t] of Object.entries(ex.files || {})) fs.set(n, { text: t });
  const file = ex.edit || Object.keys(ex.files || { 'main.c': '' })[0];
  const ctx = { history: [] };
  const ws = new Workspace({ file, fs, multi: !!ex.multi, code: st && st.code != null ? st.code : (fs.get(file) || { text: '' }).text, showMemory: false, onChange: (v) => Store().saveCode(ex.id, v), onEvent: (ev) => {
    ctx.history.push(ev);
    let changed = false;
    for (const x of goals) {
      if (x.ok) continue;
      if (x.g.after && !goals.find((y) => y.g.id === x.g.after).ok) continue;
      let ok = false;
      try { ok = x.g.check(ev, ctx, ws); } catch (e) { ok = false; }
      if (ok) { x.ok = true; x.el.classList.add('ok'); changed = true; if (x.g.expl) x.el.appendChild(h('div.goal-expl.md', { html: UI.md(x.g.expl) })); }
    }
    if (changed && goals.every((x) => x.ok)) {
      Store().record(ex.id, 1, ex.skills || [], { kind: 'shell' });
      UI.clear(fin);
      fin.appendChild(h('div.fb-ok', 'Tous les objectifs sont atteints !'));
      if (ex.after) fin.appendChild(h('div.md', { html: UI.md(ex.after) }));
      fin.appendChild(h('div.ex-foot', h('button.btn.btn-primary', { onclick: () => done(true) }, 'Continuer', UI.icon('next'))));
    }
  } });
  if (ex.noRunButton) ws.runBtn.style.display = 'none';
  if (ex.noEditor) ws.el.classList.add('ws-noeditor');
  el.appendChild(h('div.ex-split', left, ws.el));
  setTimeout(() => ws.shell.input.focus({ preventScroll: true }), 50);
  return el;
};

function confirmBox(anchor, msg, yes) {
  const box = h('div.confirm', h('span', msg), h('button.btn.btn-primary', { onclick: () => { yes(); box.remove(); } }, 'Oui'), h('button.btn', { onclick: () => box.remove() }, 'Non'));
  anchor.prepend(box);
  return false;
}
UI.confirmBox = confirmBox;

})(typeof globalThis !== 'undefined' ? globalThis : this);
