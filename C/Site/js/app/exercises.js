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
  // opts : {file, code, onChange(texte, fichier), paper, runCmd, extraFiles, showMemory, onEvent, files: [fichiers modifiables]}
  constructor(opts) {
    this.o = opts || {};
    this.file = this.o.file || 'main.c';
    this.fs = this.o.fs || new Map();
    this.marksBy = {};
    if (this.o.extraFiles) for (const [n, t] of Object.entries(this.o.extraFiles)) this.fs.set(n, { text: t });
    this.ed = new UI.Editor({ value: this.o.code || '', paper: this.o.paper, minLines: 8, mode: UI.editorMode(this.file), onChange: (v) => { this.fs.set(this.file, { text: v, mtime: UI.fsTick() }); if (this.o.onChange) this.o.onChange(v, this.file); }, onRun: () => this.run() });
    const cur = this.fs.get(this.file);
    if (!cur || cur.text !== this.ed.value) this.fs.set(this.file, { text: this.ed.value, mtime: cur ? UI.fsTick() : 0 });
    this.shell = new UI.Shell({ fs: this.fs, trace: true, onEvent: (ev) => this.onShell(ev) });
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
    // plusieurs fichiers modifiables : un onglet par fichier
    this.ftabs = {};
    const names = this.o.files && this.o.files.length > 1 ? this.o.files : null;
    const fileBar = names ? h('div.ws-files', names.map((n) => (this.ftabs[n] = h('button.ws-ftab' + (n === this.file ? '.on' : ''), { onclick: () => this.open(n), title: 'Ouvrir ' + n }, n)))) : h('span.ws-file', this.file);
    this.edHead = h('div.ws-edhead', fileBar, this.actions);
    this.el = h('div.workspace', h('div.ws-editor', this.edHead, this.ed.el), h('div.ws-bottom', tabBar, panes));
    this.tab('term');
    this.mem.render();
    this.el.addEventListener('keydown', (e) => { if (this.cur === 'mem' && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'INPUT') this.mem.key(e); });
  }
  tab(id) {
    this.cur = id;
    for (const [k, t] of Object.entries(this.tabs)) { t.b.classList.toggle('on', k === id); t.p.style.display = k === id ? '' : 'none'; }
  }
  // affiche un autre fichier dans l'éditeur
  open(name) {
    if (name === this.file) return;
    this.file = name;
    const x = this.fs.get(name);
    this.ed.setMode(UI.editorMode(name));
    this.ed.value = x && typeof x.text === 'string' ? x.text : '';
    this.ed.mark(this.marksBy[name] || []);
    for (const [n, b] of Object.entries(this.ftabs)) b.classList.toggle('on', n === name);
  }
  get code() { return this.ed.value; }
  set code(v) { this.ed.value = v; this.fs.set(this.file, { text: v }); }
  run() {
    if (this.shell.prog) this.shell.interrupt();
    this.fs.set(this.file, { text: this.ed.value });
    const out = this.file.replace(/\.c$/, '');
    this.tab('term');
    this.shell.exec(this.o.runCmd || `gcc -Wall -Wextra ${this.file} -o ${out} -lm && ./${out}`);
  }
  onShell(ev) {
    if (ev.type === 'gcc') {
      // repères d'erreurs dans la marge, fichier par fichier
      const by = {};
      for (const d of (ev.build && ev.build.diags) || []) if (d.sev === 'error' || d.sev === 'warning') (by[d.file] || (by[d.file] = [])).push([d.line, d.sev === 'error' ? 'error' : 'warning']);
      const compiled = ev.mode === 'c' ? [ev.file] : Object.keys((ev.build && ev.build.sources) || {});
      for (const f of compiled.concat(Object.keys(by))) this.marksBy[f] = by[f] || [];
      this.ed.mark(this.marksBy[this.file] || []);
      for (const [n, b] of Object.entries(this.ftabs)) {
        const m = this.marksBy[n] || [];
        b.classList.toggle('has-err', m.some((x) => x[1] === 'error'));
        b.classList.toggle('has-warn', !m.some((x) => x[1] === 'error') && m.some((x) => x[1] === 'warning'));
      }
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

/* ---------- petites erreurs dans un exercice ligne par ligne ----------
   Un oubli de ponctuation (le « ; » final, une « ) », un « " »…) ou une faute de frappe dans un mot
   (lettres inversées, en trop, en moins, majuscule) : la ligne reste à corriger, mais l'erreur ne
   compte pas dans le score. Une erreur de sens (%d au lieu de %f, = au lieu de ==, & oublié,
   malloc au lieu de calloc…) compte toujours. */
const C_WORDS = ['auto', 'break', 'case', 'char', 'const', 'continue', 'default', 'double', 'else', 'enum', 'extern', 'float', 'goto', 'long', 'register', 'return', 'short', 'signed', 'sizeof', 'static', 'struct', 'switch', 'typedef', 'union', 'unsigned', 'void', 'volatile', 'while', 'include', 'define', 'ifdef', 'ifndef', 'endif', 'main', 'NULL', 'EOF', 'FILE', 'EXIT_SUCCESS', 'EXIT_FAILURE'];
const lineMatches = (st, v) => (st.expect || []).some((e) => canon(e) === canon(v)) || !!(st.re && new RegExp(st.re).test(v.trim()));
// distance entre deux mots, une inversion de deux lettres voisines comptant pour 1
function typoDist(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}
// renvoie {missing: c} ou {got, want, caseOnly} si v n'est qu'à une petite erreur d'une ligne attendue, sinon null ;
// known : mots qui existent vraiment (fonctions, mots-clés, noms du programme) : en écrire un autre n'est pas une faute de frappe
function smallSlip(st, v, known) {
  for (const c of [';', ')', '"', '}', ']', '\'']) {
    for (let i = v.length; i >= 0; i--) if (lineMatches(st, v.slice(0, i) + c + v.slice(i))) return { missing: c };
  }
  const words = (s) => canon(s).match(/[A-Za-z_]\w*|\d+|\S/g) || [];
  const tv = words(v);
  for (const e of st.expect || []) {
    const te = words(e);
    if (te.length !== tv.length) continue;
    const diff = [];
    for (let i = 0; i < te.length; i++) if (te[i] !== tv[i]) diff.push(i);
    if (diff.length !== 1) continue;
    const got = tv[diff[0]], want = te[diff[0]];
    if (!/^[A-Za-z_]\w{3,}$/.test(want) || !/^[A-Za-z_]\w*$/.test(got) || known.has(got)) continue;
    const caseOnly = got.toLowerCase() === want.toLowerCase();
    if (caseOnly || typoDist(got, want) <= 1) return { got, want, caseOnly };
  }
  return null;
}
function slipText(s) {
  if (s.got) return s.caseOnly ? `Attention aux majuscules et minuscules dans « ${s.got} » : le C les distingue.` : `Faute de frappe : relis l'orthographe de « ${s.got} ».`;
  return {
    ';': 'Il manque quelque chose à la fin : en C, une instruction se termine par un point-virgule « ; ».',
    ')': 'Il manque une parenthèse fermante : chaque « ( » doit avoir son « ) ».',
    '"': 'Il manque un guillemet " : une chaîne de caractères commence ET se termine par ".',
    '}': 'Il manque une accolade fermante « } ».',
    ']': 'Il manque un crochet fermant « ] ».',
    '\'': 'Il manque une apostrophe : un caractère s\'écrit entre deux apostrophes, comme \'a\'.',
  }[s.missing];
}
UI.smallSlip = smallSlip;

/* ---------- rendu de chaque type ---------- */
const R = UI.Ex = {};

R.lesson = function (ex, done) {
  const el = h('div.ex-lesson');
  el.appendChild(h('div.md', { html: UI.md(ex.body || '') }));
  if (ex.annot) el.appendChild(annotated(ex.annot, ex.annotMode));
  if (ex.after) el.appendChild(h('div.md', { html: UI.md(ex.after) }));
  el.appendChild(h('div.ex-foot',
    ex.tryCode && UI.openSandbox ? h('button.btn', { onclick: () => UI.openSandbox(ex.tryCode) }, UI.icon('code'), 'Essayer ce code dans le bac à sable') : '',
    h('button.btn.btn-primary', { onclick: () => { Store().record(ex.id, 1, ex.skills || [], { kind: 'lesson' }); done(true); } }, UI.icon('check'), 'J\'ai compris, on continue')));
  return el;
};

/* code annoté : chaque ligne se déplie, chaque mot est expliqué */
function annotated(annot, mode) {
  const hl = mode === 'make' ? UI.highlightMake : UI.highlightC;
  const box = h('div.annot');
  const detail = h('div.annot-detail');
  const lines = [];
  annot.forEach((ln, i) => {
    const row = h('button.annot-line', { onclick: () => sel(i) }, h('span.cv-n', String(i + 1)), h('span.cv-c', { html: hl(ln.code) || ' ' }));
    if (!ln.expl && !ln.words) row.classList.add('annot-blank');
    lines.push(row);
  });
  const sel = (i) => {
    lines.forEach((r, j) => r.classList.toggle('on', i === j));
    const ln = annot[i];
    UI.clear(detail);
    detail.appendChild(h('div.annot-code', { html: hl(ln.code) || '(ligne vide)' }));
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
  if (ex.stdin) el.appendChild(h('p.muted', 'L\'utilisateur tape au clavier : ', h('code', ex.stdin.replace(/\n/g, '⏎ '))));
  const ta = h('textarea.predict-in', { rows: Math.max(3, (ex.rows || 4)), spellcheck: 'false', placeholder: 'Ce qui s\'affiche, ligne par ligne…' });
  el.appendChild(ta);
  const fb = h('div.ex-feedback');
  const mem = new UI.MemView();
  const check = () => {
    UI.clear(fb);
    const r = CC.exec([{ name: 'main.c', src: ex.code }], { stdin: ex.stdin || '', stdinClosed: true, seed: 7, trace: true, echoInput: false, Wall: true });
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
  let k = 0, errors = 0, slips = 0, stepErr = 0;
  const lines = [];
  // mots qui existent vraiment (fonctions de la bibliothèque, mots-clés, noms du programme) :
  // en écrire un autre à la place du mot attendu est une erreur de sens, pas une faute de frappe
  const known = new Set(C_WORDS.concat(Object.keys(CC.LIB_INDEX || {})));
  for (const s of [ex.pre || '', ex.post || ''].concat(ex.steps.map((x) => (x.expect || [])[0] || x.show || ''))) for (const w of s.match(/[A-Za-z_]\w*/g) || []) known.add(w);
  // ex.pre / ex.post : code fourni avant et après les lignes à écrire (par exemple les #include et le main)
  const given = { pre: false, post: false };
  const givenBox = (k, label, code) => {
    const d = h('details.lines-given', given[k] ? { open: true } : null, h('summary', label), UI.codeView(code.replace(/\n$/, '')));
    d.addEventListener('toggle', () => { given[k] = d.open; });
    return d;
  };
  const showCode = () => {
    UI.clear(written);
    if (ex.pre) written.appendChild(givenBox('pre', 'Début du programme (fourni)', ex.pre));
    if (!lines.length) written.appendChild(h('p.muted', ex.pre ? 'Tes lignes apparaîtront ici, à la suite du code fourni.' : 'Ton programme apparaîtra ici, ligne après ligne.'));
    else written.appendChild(UI.codeView(lines.join('\n')));
    if (ex.post) written.appendChild(givenBox('post', 'Suite du programme (fournie)', ex.post));
  };
  const step = () => {
    UI.clear(area);
    showCode();
    if (k >= ex.steps.length) {
      // un programme écrit jusqu'au bout est validé ; seules les erreurs de sens baissent le score (maîtrise)
      const score = Math.max(0.5, 1 - errors * 0.05);
      Store().record(ex.id, score, ex.skills || [], { kind: 'lines', validated: true });
      area.appendChild(h('div.fb-ok', 'Programme terminé : exercice validé !'));
      if (errors || slips) {
        const parts = [];
        if (errors) parts.push(errors === 1 ? '1 erreur comptée' : `${errors} erreurs comptées`);
        if (slips) parts.push(slips === 1 ? '1 petite faute de frappe ou d\'oubli de ponctuation, qui ne compte pas' : `${slips} petites fautes de frappe ou oublis de ponctuation, qui ne comptent pas`);
        area.appendChild(h('p.muted', parts.join(', ') + '.'));
      }
      if (ex.final) area.appendChild(h('div.md', { html: UI.md(ex.final) }));
      if (ex.runnable !== false) {
        const prog = (ex.pre || '') + lines.join('\n') + '\n' + (ex.post || '');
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
      const ok = lineMatches(st, v);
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
      stepErr++;
      const slip = v.trim() ? smallSlip(st, v, known) : null;
      if (slip) slips++; else errors++;
      let msg = 'Pas encore. ';
      for (const m of st.mistakes || []) if (new RegExp(m[0]).test(v)) { msg = m[1]; break; }
      if (msg === 'Pas encore. ') {
        if (slip) msg = slipText(slip);
        else if (st.expect && st.expect[0] && /;\s*$/.test(st.expect[0]) && !/;\s*$/.test(v)) msg = 'Il manque quelque chose à la fin : en C, une instruction se termine par un point-virgule « ; ».';
        else if ((v.match(/\(/g) || []).length !== (v.match(/\)/g) || []).length) msg = 'Les parenthèses ne sont pas équilibrées : chaque « ( » doit avoir son « ) ».';
        else if ((v.match(/"/g) || []).length % 2) msg = 'Il manque un guillemet " : une chaîne de caractères commence ET se termine par ".';
        else msg += 'Relis la consigne attentivement.';
      }
      fb.appendChild(h('div.fb-ko.md', { html: UI.md(msg) }));
      if (slip) fb.appendChild(h('p.muted', 'Petite erreur : corrige-la, elle ne compte pas dans ton score.'));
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

/* correction d'un exercice de code : compile le code avec les fichiers fournis, lance les tests,
   vérifie les exigences (ex.must) et les avertissements (ex.noWarnings) */
function gradeExercise(ex, code) {
  const file = ex.file || 'main.c';
  // les autres fichiers .c / .h fournis (main.c, module.h…) font partie du programme
  const files = [{ name: file, src: code }].concat(Object.entries(ex.files || {}).filter(([n]) => /\.[ch]$/.test(n) && n !== file).map(([name, src]) => ({ name, src })));
  const b = CC.build(files, { Wall: true, Wextra: true, lm: true });
  const res = [];
  if (!b.ok) return { b, res, pass: 0, total: (ex.tests || []).length, reqFails: [], warns: [], allOk: false };
  const warns = b.diags.filter((d) => d.sev === 'warning');
  let pass = 0;
  const tests = (ex.tests || []).map((t) => t.outSol ? Object.assign({}, t, { out: UI.solutionOutput(ex, t) }) : t);
  for (const t of tests) {
    const vg = t.mem || (ex.mem && t.mem !== false);
    const r = CC.run(b.prog, { valgrind: !!vg, failAlloc: t.failAlloc, stdin: t.stdin || '', stdinClosed: true, args: t.args || [], progName: './' + file.replace(/\.c$/, ''), seed: 11, echoInput: false, tty: false, maxSteps: 3e6, files: t.files ? Object.entries(t.files).map(([name, data]) => ({ name, data })) : [] });
    const got = r.stdout;
    let ok;
    if (t.out !== undefined) ok = UI.normOut(got) === UI.normOut(t.out);
    else if (t.outRe) ok = new RegExp(t.outRe).test(got);
    else ok = true;
    if (t.code !== undefined && r.exitCode !== t.code) ok = false;
    if (r.signal || r.timeout) ok = false;
    const mem = vg ? UI.Valgrind.testReport(r, b.prog) : null;
    if (mem && !mem.ok) ok = false;
    if (ok) pass++;
    res.push({ t, r, ok, got, mem });
  }
  // exigences sur le code (ex. utiliser une fonction)
  const reqFails = [];
  for (const m of ex.must || []) if (!new RegExp(m[0], 'm').test(code)) reqFails.push(m[1]);
  const total = tests.length;
  const allOk = pass === total && !reqFails.length && !(ex.noWarnings && warns.length);
  return { b, res, pass, total, reqFails, warns, allOk };
}
UI.gradeExercise = gradeExercise;

/* programme complet (ou chasse au bug) vérifié par des tests */
R.code = function (ex, done, ctx) {
  const st = Store().state.ex[ex.id];
  const saved = st && st.code;
  const el = h('div.ex-code');
  const left = h('div.ex-statement', h('div.md', { html: UI.md(ex.q) }));
  if (ex.example) left.appendChild(h('div.md', { html: UI.md('**Exemple d\'exécution :**\n```term\n' + ex.example + '\n```') }));
  const file = ex.file || 'main.c';
  // ex.run : commande d'exécution (ex. « ./main kayak » ou « ./main < mots.txt »), après la compilation
  // ex.runCmd : commande complète (projet en plusieurs fichiers : « gcc main.c stats.c -o notes && ./notes »)
  const runCmd = ex.runCmd || (ex.run ? `gcc -Wall -Wextra ${file} -o ${file.replace(/\.c$/, '')} -lm && ${ex.run}` : undefined);
  // révision : on réécrit le programme depuis le code de départ, l'ancien code reste à portée d'un clic
  const revise = !!(ctx && ctx.revise) && saved != null && saved !== (ex.starter || '');
  const ws = new Workspace({ file, code: saved != null && !revise ? saved : (ex.starter || ''), tests: true, extraFiles: ex.files, runCmd, onChange: (v) => Store().saveCode(ex.id, v), paper: ctx && ctx.paper });
  if (revise) {
    const box = h('div.callout.callout-revise', h('div.callout-t', 'Révision'),
      h('p', ex.type === 'bug' ? 'Tu as déjà corrigé ce programme : retrouve le bug sans regarder ta correction. C\'est ce qui ancre la notion pour l\'examen.'
        : 'Tu as déjà réussi cet exercice : réécris le programme depuis le début, sans regarder ta solution. C\'est ce qui ancre la notion pour l\'examen.'));
    box.appendChild(h('button.btn.btn-small', { onclick: () => { ws.code = saved; Store().saveCode(ex.id, saved); box.remove(); } }, 'Reprendre mon ancien code'));
    left.prepend(box);
  }
  if (ex.run || ex.runCmd) ws.runBtn.title = 'Compiler puis lancer : ' + (ex.runCmd || ex.run) + ' (Ctrl+Entrée)';
  // mode papier : pas de couleurs, et pas d'exécution ni de mémoire avant d'avoir rendu sa copie (comme à l'examen)
  const paper = !!(ctx && ctx.paper);
  let locked = paper;
  const checkLabel = h('span', paper ? 'Rendre ma copie' : 'Vérifier');
  const checkBtn = h('button.btn.btn-primary', { onclick: () => check() }, UI.icon('check'), checkLabel);
  if (paper) {
    ws.runBtn.style.display = 'none';
    if (ws.tabs.mem) ws.tabs.mem.b.style.display = 'none';
    ws.run = () => { if (!locked) Workspace.prototype.run.call(ws); };
    left.prepend(h('div.callout.callout-paper', h('div.callout-t', 'Mode papier'),
      h('p', 'Comme à l\'examen : écris tout le programme sans le compiler, relis-le, puis rends ta copie. Ensuite, tu pourras l\'exécuter et le corriger.'),
      h('button.btn.btn-small', { onclick: () => { const e = Store().state.ex[ex.id] || (Store().state.ex[ex.id] = { tries: 0, best: 0, hints: 0, t: 0 }); e.paperOff = true; Store().changed(); done(false, true); } }, 'Revenir à l\'éditeur normal pour cet exercice')));
  }
  const unlock = () => {
    if (!locked) return;
    locked = false;
    ws.runBtn.style.display = '';
    if (ws.tabs.mem) ws.tabs.mem.b.style.display = '';
    checkLabel.textContent = 'Vérifier';
  };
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
  if (!(ctx && ctx.noHints)) left.appendChild(hintBox);
  el.appendChild(h('div.ex-split', left, ws.el));
  let lastFeedback = '';
  const check = () => {
    unlock();
    ws.tab('tests');
    UI.clear(ws.testsEl);
    const g = gradeExercise(ex, ws.code);
    const { b, res, pass, total, reqFails, warns, allOk } = g;
    lastFeedback = b.text || '';
    if (!b.ok) {
      ws.testsEl.appendChild(h('div.fb-ko', 'Le programme ne compile pas. Lis le message de gcc ci-dessous (la première erreur est la plus importante).'));
      ws.testsEl.appendChild(h('pre.code.plain', b.text));
      Store().record(ex.id, 0, ex.skills || [], { kind: 'code', code: ws.code, hints: shown });
      return;
    }
    // tous les tests passent : l'exercice est validé ; les indices lus baissent seulement le score (la maîtrise)
    const score = (total ? pass / total : 1) * (reqFails.length ? 0.7 : 1) * (ex.noWarnings && warns.length ? 0.8 : 1) * (shown ? Math.max(0.6, 1 - 0.1 * shown) : 1);
    ws.testsEl.appendChild(h('div.fb-' + (allOk ? 'ok' : 'ko'), allOk ? `Bravo, tous les tests passent (${pass}/${total}) !` : `${pass} test${pass > 1 ? 's' : ''} sur ${total} réussi${pass > 1 ? 's' : ''}.`));
    if (warns.length) ws.testsEl.appendChild(h('div.fb-warn', `gcc affiche ${warns.length} avertissement${warns.length > 1 ? 's' : ''} : lis-le${warns.length > 1 ? 's' : ''} (terminal), un avertissement cache souvent un vrai bug.`));
    for (const m of reqFails) ws.testsEl.appendChild(h('div.fb-ko.md', { html: UI.md(m) }));
    res.forEach((x, i) => {
      const row = h('details.test' + (x.ok ? '.ok' : '.ko'), !x.ok && !res.slice(0, i).some((y) => !y.ok) ? { open: true } : null,
        h('summary', h('span.test-dot'), `Test ${i + 1}${x.t.name ? ' — ' + x.t.name : ''}`, x.ok ? '' : ' : échec'));
      if (x.t.stdin) row.appendChild(h('div.test-l', 'Entrée tapée : ', h('code', x.t.stdin.replace(/\n/g, '⏎ '))));
      if (x.t.args && x.t.args.length) row.appendChild(h('div.test-l', 'Arguments : ', h('code', x.t.args.join(' '))));
      if (x.t.failAlloc) row.appendChild(h('div.test-l', 'Situation simulée : ', h('code', `l'allocation n° ${[].concat(x.t.failAlloc).join(', ')} échoue (malloc/calloc/realloc renvoie NULL)`)));
      if (x.mem) row.appendChild(h('div.test-l', x.mem.ok ? 'valgrind : aucune erreur, aucune fuite.' : `valgrind : ${x.mem.errors ? x.mem.errors + ' erreur' + (x.mem.errors > 1 ? 's' : '') : ''}${x.mem.errors && x.mem.leaks ? ', ' : ''}${x.mem.leaks ? x.mem.leaks + ' bloc' + (x.mem.leaks > 1 ? 's' : '') + ' jamais libéré' + (x.mem.leaks > 1 ? 's' : '') : ''}${!x.mem.errors && !x.mem.leaks ? 'le programme a planté' : ''}.`));
      row.appendChild(h('div.test-cols', h('div', h('div.test-l', 'Sortie obtenue'), h('pre.code.plain', (x.got || '') + (x.r.shell ? '\n' + x.r.shell : '') + (x.r.timeout ? '\n[arrêté : trop long, boucle infinie ?]' : ''))),
        x.t.out !== undefined ? h('div', h('div.test-l', 'Sortie attendue'), h('pre.code.plain', x.t.out)) : ''));
      if (x.mem && !x.mem.ok) row.appendChild(h('details.vg-rep', { open: true }, h('summary', 'Rapport valgrind --leak-check=full'), h('pre.code.plain.term-vg', x.mem.text)));
      ws.testsEl.appendChild(row);
    });
    lastFeedback = (b.text || '') + '\n' + res.map((x, i) => `Test ${i + 1} ${x.ok ? 'OK' : 'ÉCHEC'} — entrée ${JSON.stringify(x.t.stdin || '')} — obtenu ${JSON.stringify(x.got)}${x.t.out !== undefined ? ' — attendu ' + JSON.stringify(x.t.out) : ''}${x.mem && !x.mem.ok ? '\n' + x.mem.text : ''}`).join('\n') + (reqFails.length ? '\n' + reqFails.join('\n') : '');
    Store().record(ex.id, allOk ? score : Math.min(score, 0.7), ex.skills || [], { kind: paper ? 'paper' : 'code', code: ws.code, hints: shown, validated: allOk });
    if (allOk && shown) ws.testsEl.appendChild(h('p.muted', `Exercice validé. Tu as lu ${shown} indice${shown > 1 ? 's' : ''} : ta maîtrise de la notion augmente un peu moins que sans aide, rien de plus.`));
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
  const file = ex.edit || (ex.editFiles && ex.editFiles[0]) || Object.keys(ex.files || { 'main.c': '' })[0];
  // plusieurs fichiers modifiables (main.c, pile.h, Makefile…) : on retrouve ce que l'étudiant avait écrit
  if (ex.editFiles && st && st.files) for (const [n, t] of Object.entries(st.files)) if (ex.editFiles.includes(n)) fs.set(n, { text: t, mtime: 0 });
  const ctx = { history: [] };
  const ws = new Workspace({ file, fs, files: ex.editFiles, code: ex.editFiles ? (fs.get(file) || { text: '' }).text : st && st.code != null ? st.code : (fs.get(file) || { text: '' }).text, showMemory: false,
    onChange: (v, name) => { if (ex.editFiles) Store().saveFile(ex.id, name, v); else Store().saveCode(ex.id, v); }, onEvent: (ev) => {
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
  if (ex.editFiles) ws.actions.appendChild(h('button.btn.btn-icon', { title: 'Revenir aux fichiers de départ', onclick: () => { confirmBox(ws.el, 'Effacer tes modifications et revenir aux fichiers de départ ?', () => {
    for (const n of ex.editFiles) ws.fs.set(n, { text: (ex.files || {})[n] || '', mtime: UI.fsTick() });
    const e = Store().state.ex[ex.id];
    if (e) { delete e.files; Store().changed(); }
    ws.ed.value = ws.fs.get(ws.file).text;
  }); } }, UI.icon('reset')));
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
