/* Révisions Systèmes : les différents types d'exercices.
   lesson (leçon + code annoté mot par mot), qcm, predict (prédire la sortie), lines (écrire ligne par ligne),
   code (programme complet testé, ou chasse au bug), shell (terminal : ps, kill, pstree…).
   Ailleurs : gantt (ordonnancement à la main), calc (conversions), asm (programme RISC-V).
   ex.lang : 'asm' pour un code en assembleur (leçon, quiz, prédire, ligne à ligne). */
(function (G) {
'use strict';
const UI = G.UI, CC = G.CC;
const h = UI.h;
const Store = () => UI.Store;

/* ---------- espace de travail : éditeur + terminaux + processus ---------- */
class Workspace {
  // opts : {file, code, onChange(texte, fichier), paper, runCmd, extraFiles, files: [fichiers modifiables], terms: [noms des terminaux], onEvent, tests, args, stdin, sched, simple: un seul programme, sans l'onglet « Processus »}
  constructor(opts) {
    this.o = opts || {};
    this.file = this.o.file || 'main.c';
    this.world = new UI.World({ sched: this.o.sched });
    this.fs = this.world.dir;
    this.marksBy = {};
    for (const [n, t] of Object.entries(this.o.extraFiles || {})) this.fs.put(n, { text: t });
    this.ed = new UI.Editor({ value: this.o.code || '', paper: this.o.paper, minLines: 8, mode: UI.editorMode(this.file), onChange: (v) => { this.fs.put(this.file, { text: v }); if (this.o.onChange) this.o.onChange(v, this.file); }, onRun: () => this.run() });
    if (!this.o.noFile) this.fs.put(this.file, { text: this.ed.value });
    this.terms = [];
    this.tabs = {};
    this.tabBar = h('div.ws-tabs');
    this.panes = h('div.ws-panes');
    this.addBtn = h('button.ws-tab.ws-add', { title: 'Ouvrir un autre terminal (sur la même machine)', 'aria-label': 'Ouvrir un autre terminal', onclick: () => { this.tab(this.addTerm()); } }, '+');
    this.tabBar.appendChild(this.addBtn);
    for (const n of this.o.terms || ['Terminal']) this.addTerm(n);
    this.tree = new UI.ProcTree(this.world);
    if (!this.o.simple) this.mk('procs', 'Processus', 'tree', this.tree.el);
    this.steps = new UI.ProcView({ get: () => this.source() });
    if (this.o.showSteps !== false) this.mk('steps', 'Pas à pas', 'step', this.steps.el);
    if (this.o.tests) { this.testsEl = h('div.ws-tests', h('p.mv-empty', 'Clique sur « Vérifier » pour lancer les tests.')); this.mk('tests', 'Tests', 'check', this.testsEl); }
    this.runBtn = h('button.btn.btn-primary', { onclick: () => this.run(), title: 'Compiler puis exécuter (Ctrl+Entrée)' }, UI.icon('play'), 'Exécuter');
    this.actions = h('div.ws-actions', this.runBtn);
    // plusieurs fichiers modifiables : un onglet par fichier
    this.ftabs = {};
    const names = this.o.files && this.o.files.length > 1 ? this.o.files : null;
    const fileBar = names ? h('div.ws-files', names.map((n) => (this.ftabs[n] = h('button.ws-ftab' + (n === this.file ? '.on' : ''), { onclick: () => this.open(n), title: 'Ouvrir ' + n }, n)))) : h('span.ws-file', this.file);
    this.edHead = h('div.ws-edhead', fileBar, this.actions);
    this.bottom = h('div.ws-bottom', this.tabBar, this.panes);
    this.el = h('div.workspace', h('div.ws-editor', this.edHead, this.ed.el), this.bottom);
    this.tab(this.terms[0].id);
    this.world.on((ev) => this.onWorld(ev));
    this.world.o_detached = () => !this.el.isConnected;
    // la machine reprend quand on revient sur la page
    this.el.addEventListener('pointerdown', () => { if (!this.world.timer && this.world.user().length) this.world.start(); });
  }
  mk(id, label, icon, el) {
    const b = h('button.ws-tab', { onclick: () => this.tab(id) }, UI.icon(icon), label);
    const p = h('div.ws-pane', el);
    if (id.startsWith('term')) this.tabBar.insertBefore(b, this.addBtn); else this.tabBar.appendChild(b);
    this.panes.appendChild(p);
    this.tabs[id] = { b, p };
  }
  addTerm(name) {
    const n = this.terms.length + 1, id = 'term' + n;
    const sh = new UI.Shell(this.world, {});
    if (n === 2 && !name && this.tabs.term1) this.tabs.term1.b.lastChild.textContent = 'Terminal 1';
    sh.name = name || 'Terminal ' + n;
    this.terms.push({ id, sh, name: sh.name });
    this.mk(id, sh.name, 'terminal', sh.el);
    p2hide(this.tabs[id]);
    return id;
  }
  get shell() { const t = this.terms.find((x) => x.id === this.curTerm) || this.terms[0]; return t.sh; }
  tab(id) {
    if (id === 'term') id = this.curTerm || 'term1';
    this.cur = id;
    if (id.startsWith('term')) this.curTerm = id;
    for (const [k, t] of Object.entries(this.tabs)) { t.b.classList.toggle('on', k === id); t.p.style.display = k === id ? '' : 'none'; }
    if (id === 'procs') this.tree.render();
    if (id.startsWith('term')) this.shell.scroll();
  }
  // le résultat est sous l'éditeur : on fait défiler la page juste ce qu'il faut pour le voir
  reveal() {
    const m = this.el.closest('.main') || document.scrollingElement, r = this.bottom.getBoundingClientRect(), v = m.getBoundingClientRect ? m.getBoundingClientRect() : { top: 0, bottom: innerHeight };
    const b = document.querySelector('.mp-bubble'), bub = b && !b.hidden ? b.getBoundingClientRect() : null;
    // le bas du terminal reste au-dessus de la bulle « Aide-mémoire »
    const top = Math.max(0, v.top), bot = Math.min(innerHeight, v.bottom, bub ? bub.top : Infinity);
    if (r.bottom <= bot && r.top >= top) return;
    m.scrollBy({ top: r.height > bot - top ? r.top - top - 6 : r.bottom - bot + 8, behavior: 'smooth' });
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
  // tous les fichiers modifiables
  get codes() { const r = {}; for (const n of this.o.files || [this.file]) { const x = this.fs.get(n); r[n] = n === this.file ? this.ed.value : (x && x.text) || ''; } return r; }
  get code() { return this.ed.value; }
  set code(v) { this.ed.value = v; this.fs.put(this.file, { text: v }); }
  source() {
    const files = [{ name: this.file, src: this.ed.value }];
    for (const [n, x] of this.fs) if (/\.h$/.test(n) && x.text != null && n !== this.file) files.push({ name: n, src: x.text });
    return { files, src: this.ed.value, args: this.o.args || [], stdin: this.o.stdin || '' };
  }
  run() {
    this.fs.put(this.file, { text: this.ed.value });
    const out = this.file.replace(/\.c$/, '');
    // deux programmes (alice.c, bob.c) : chacun dans son terminal
    const i = this.o.files && this.o.files.length > 1 && this.o.terms && this.o.terms.length === this.o.files.length ? this.o.files.indexOf(this.file) : -1;
    this.tab(i >= 0 ? this.terms[i].id : 'term');
    this.shell.restart(typeof this.o.runCmd === 'function' ? this.o.runCmd(this.file) : this.o.runCmd || `gcc -Wall ${this.file} -o ${out} && ./${out}`);
    this.shell.input.focus({ preventScroll: true });
    this.reveal();
  }
  onWorld(ev) {
    if (ev.type === 'tick') { if (this.cur === 'procs' && Date.now() - (this.treeT || 0) > 250) { this.treeT = Date.now(); this.tree.render(); } return; }
    if (ev.type === 'interne') this.shell.print('Erreur interne du simulateur : ' + ev.message + ' (ce n\'est pas ta faute).\n', 'term-err');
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
    if (this.o.onEvent) this.o.onEvent(ev);
  }
}
const p2hide = (t) => { t.p.style.display = 'none'; };
UI.Workspace = Workspace;

// un exercice de la partie Introduction (représentation des données, C, mémoire, assembleur)
UI.isIntro = (id) => !!(UI.Content && UI.Content.chapters.some((c) => c.part === 'intro' && c.items.some((x) => x.id === id)));

/* ---------- demander à Claude (en dernier recours, après les indices) ---------- */
const HELP_ROLE = {
  prog: `Tu es un tuteur de programmation système en C sous Linux, patient et précis, pour quelqu'un en 3e année d'école d'ingénieurs qui révise un examen sur papier (processus, fork, wait, exec, signaux, tubes, tubes nommés, mémoire partagée, sémaphores, threads).
Le style attendu est celui du corrigé de son prof : if (fork() == 0) { … }, wait(NULL) dans le père, perror juste après l'exec, sigaction plutôt que signal, fermeture des extrémités inutiles des tubes ; il faut éviter les processus zombies et orphelins.`,
  intro: `Tu es un tuteur d'introduction aux systèmes, patient et précis, pour quelqu'un en 3e année d'école d'ingénieurs qui révise un examen sur papier (binaire, complément à deux, flottants IEEE 754, ASCII et UTF-8, hexadécimal, sections d'un programme C, compilation).
Le style attendu est celui du corrigé de son prof : un affichage en binaire bit par bit avec (x >> n) & 1 dans une boucle sur sizeof(int)*8, memcpy vers un int pour lire les bits d'un float, une boucle while (s[i] != 0) pour parcourir une chaîne.`,
  asm: `Tu es un tuteur d'assembleur RISC-V 32 bits, patient et précis, pour quelqu'un en 3e année d'école d'ingénieurs qui révise un examen sur papier.
Le code tourne dans le simulateur Jupiter : point d'entrée __start déclaré avec .globl, sections .rodata, .data, .bss, .text ; appels système avec ecall, numéro du service dans a0 et argument dans a1 (1 : afficher l'entier contenu dans a1 ; 4 : afficher la chaîne dont l'adresse est dans a1 ; 5 : lire un entier, résultat dans a0 ; 8 : lire une chaîne, adresse du tampon dans a1 et sa taille dans a2 ; 10 : terminer ; 11 : afficher un caractère). Ne parle pas de la convention de Linux ou de RARS (numéro dans a7) : elle ne s'applique pas ici.`
};
UI.claudeHelp = async function (box, ctx) {
  let sample = null;
  try { sample = G.claude && G.claude.use ? await G.claude.use('sample') : null; } catch (e) { sample = null; }
  if (!sample) { box.appendChild(h('p.muted', 'L\'aide de Claude n\'est disponible que dans la version du site ouverte sur claude.ai.')); return; }
  const out = h('div.claude-answer', h('p.muted', 'Claude réfléchit…'));
  box.appendChild(out);
  const prompt = `${ctx.lang === 'asm' ? HELP_ROLE.asm : UI.isIntro(ctx.id) ? HELP_ROLE.intro : HELP_ROLE.prog}
Tutoie la personne, sans accord au masculin ni au féminin (tu ne connais pas son genre). Réponds en français, en 200 mots maximum, en texte simple (tu peux utiliser **gras** et \`code\`).
Règle importante : NE DONNE PAS la solution complète ni le programme corrigé en entier. Explique ce qui ne va pas, pourquoi, et donne un indice concret pour la prochaine étape (au plus une ou deux lignes de code d'exemple). Si le code est correct, dis-le et explique pourquoi.

Exercice : ${ctx.title}
Énoncé :
${ctx.statement}

Code actuel :
\`\`\`${ctx.lang || 'c'}
${ctx.code || '(vide)'}
\`\`\`

Messages ${ctx.lang === 'asm' ? 'de l\'assembleur' : 'du compilateur'} et résultats des tests :
${ctx.feedback || '(aucun)'}

Question posée : ${ctx.question || 'Je n\'y arrive pas, peux-tu m\'aider ?'}`;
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
// en assembleur : commentaires après #, espaces libres, et les noms de registres x10 / a0 se valent
const canonAsm = (s) => UI.asmBare(s).trim().split(/("(?:\\.|[^"\\])*")/).map((t, i) => (i % 2 ? t : t.replace(/\s+/g, ' ').replace(/ ?([,:()]) ?/g, '$1').replace(/\bx(\d+)\b/g, (m, n) => G.RV.ABI[n] || m).replace(/\bfp\b/g, 's0'))).join('').replace(/\s+"/g, ' "');
const lineMatches = (st, v, asm) => { const cn = asm ? canonAsm : canon; return (st.expect || []).some((e) => cn(e) === cn(v)) || !!(st.re && new RegExp(st.re).test(v.trim())); };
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
function smallSlip(st, v, known, asm) {
  for (const c of asm ? [',', ':', ')', '"', '\''] : [';', ')', '"', '}', ']', '\'']) {
    for (let i = v.length; i >= 0; i--) if (lineMatches(st, v.slice(0, i) + c + v.slice(i), asm)) return { missing: c };
  }
  const words = (s) => (asm ? canonAsm : canon)(s).match(/[A-Za-z_]\w*|\d+|\S/g) || [];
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
function slipText(s, asm) {
  if (asm && s.missing) return { ',': 'Il manque une virgule entre deux opérandes.', ':': 'Il manque les deux-points : un label se termine par « : » là où on le définit.', ')': 'Il manque une parenthèse fermante.', '"': 'Il manque un guillemet " : une chaîne commence ET se termine par ".', '\'': 'Il manque une apostrophe : un caractère s\'écrit entre deux apostrophes.' }[s.missing];
  if (s.got) return s.caseOnly ? `Attention aux majuscules et minuscules dans « ${s.got} »${asm ? '' : ' : le C les distingue'}.` : `Faute de frappe : relis l'orthographe de « ${s.got} ».`;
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

// le code qu'ouvre « Essayer dans le bac à sable » : un programme, ou plusieurs fichiers
function wholeCode(code, lang) {
  const files = Object.entries(typeof code === 'string' ? { 'main.c': code } : code);
  return files.map(([name, src]) => [files.length > 1 ? h('div.test-l', name) : null, UI.codeView(src.replace(/\s+$/, ''), { lang })]);
}

R.lesson = function (ex, done) {
  const el = h('div.ex-lesson');
  el.appendChild(h('div.md', { html: UI.md(ex.body || '') }));
  if (ex.annot) el.appendChild(annotated(ex.annot, ex.annotMode || ex.lang));
  if (ex.tryCode && ex.showCode) el.appendChild(h('div.lesson-code', wholeCode(ex.tryCode, ex.lang)));
  if (ex.after) el.appendChild(h('div.md', { html: UI.md(ex.after) }));
  if (ex.tryCode && !ex.showCode) el.appendChild(h('details.solution', h('summary', 'Voir le programme complet'), wholeCode(ex.tryCode, ex.lang)));
  el.appendChild(h('div.ex-foot',
    ex.tryCode && UI.openSandbox ? h('button.btn', { onclick: () => UI.openSandbox(ex.tryCode, ex.lang) }, UI.icon('code'), 'Essayer ce code dans le bac à sable') : '',
    h('button.btn.btn-primary', { onclick: () => { Store().record(ex.id, 1, ex.skills || [], { kind: 'lesson' }); done(true); } }, UI.icon('check'), 'J\'ai compris, on continue')));
  return el;
};

/* code annoté : chaque ligne se déplie, chaque mot est expliqué */
function annotated(annot, mode) {
  const hl = (s) => UI.highlight(s, mode);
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
  if (ex.code) el.appendChild(UI.codeView(ex.code, { lang: ex.lang }));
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
  const asm = ex.lang === 'asm';
  el.appendChild(UI.codeView(ex.code, { lang: ex.lang }));
  if (ex.args) el.appendChild(h('p.muted', 'Lancé avec : ', h('code', './a.out ' + ex.args.join(' '))));
  if (ex.unordered) el.appendChild(h('p.muted', 'Plusieurs ordres sont possibles : donne toutes les lignes, dans l\'ordre que tu veux.'));
  if (ex.stdin) el.appendChild(h('p.muted', 'L\'utilisateur tape au clavier : ', h('code', ex.stdin.replace(/\n/g, '⏎ '))));
  const ta = h('textarea.predict-in', { rows: Math.max(3, (ex.rows || 4)), spellcheck: 'false', placeholder: 'Ce qui s\'affiche, ligne par ligne…' });
  el.appendChild(ta);
  const fb = h('div.ex-feedback');
  const mem = asm ? new UI.AsmSteps({}) : new UI.ProcView({});
  const check = () => {
    UI.clear(fb);
    const { r, truth } = UI.predictOut(ex);
    if (!r.run) { fb.appendChild(h('pre.code.plain', r.build.text)); return; }
    // ordre : ex.unordered = toutes les lignes, dans n'importe quel ordre ; ex.accept = autres sorties possibles
    const sortL = (t) => (ex.unordered ? t.split('\n').sort().join('\n') : t);
    const got = sortL(UI.normOut(ta.value));
    let want = sortL(UI.normOut(truth));
    for (const a of ex.accept || []) if (sortL(UI.normOut(a)) === got) want = got;
    const ok = want === got;
    const wl = want.split('\n'), gl = got.split('\n');
    let same = 0;
    for (let i = 0; i < wl.length; i++) if (wl[i] === gl[i]) same++;
    const score = ok ? 1 : same / Math.max(wl.length, gl.length) * 0.5;
    fb.appendChild(h('div.fb-' + (ok ? 'ok' : 'ko'), ok ? (ex.unordered ? 'Exact ! (L\'ordre des lignes peut changer d\'une exécution à l\'autre.)' : 'Exact ! C\'est bien ce que le programme affiche.') : 'Ce n\'est pas exactement ça. Compare ligne par ligne :'));
    if (!ok) {
      const cmp = h('div.cmp');
      for (let i = 0; i < Math.max(wl.length, gl.length); i++) {
        cmp.appendChild(h('div.cmp-row' + (wl[i] === gl[i] ? '.same' : '.diff'), h('span.cmp-n', String(i + 1)), h('code.cmp-got', gl[i] === undefined ? '(rien)' : (gl[i] || ' ')), h('code.cmp-want', wl[i] === undefined ? '(rien)' : (wl[i] || ' '))));
      }
      fb.appendChild(h('div.cmp-head', h('span', ''), h('span', 'Ta réponse'), h('span', 'Sortie réelle')));
      fb.appendChild(cmp);
    }
    if (ex.expl) fb.appendChild(h('div.md', { html: UI.md(ex.expl) }));
    fb.appendChild(h('details.mem-details', h('summary', 'Voir l\'exécution instruction par instruction' + (usesFork(ex.code) ? ', processus par processus' : '')), mem.el));
    if (asm) mem.play(ex.code, UI.lines(ex.stdin));
    else { mem.sched = ex.sched || 'pere'; mem.play(r.build.prog, { stdin: ex.stdin || '', args: ex.args || [], sched: ex.sched }, ex.code); }
    Store().record(ex.id, score, ex.skills || [], { kind: 'predict' });
    fb.appendChild(h('div.ex-foot', h('button.btn', { onclick: () => done(false, true) }, UI.icon('reset'), 'Recommencer'),
      UI.openSandbox ? h('button.btn', { onclick: () => UI.openSandbox(ex.code, ex.lang) }, UI.icon('code'), 'Modifier ce code') : '',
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
  const asm = ex.lang === 'asm';
  const known = new Set(asm ? Object.keys(G.RV.OPS).concat([...G.RV.REG.keys()]) : C_WORDS.concat(Object.keys(CC.LIB_INDEX || {})));
  for (const s of [ex.pre || '', ex.post || ''].concat(ex.steps.map((x) => (x.expect || [])[0] || x.show || ''))) for (const w of s.match(/[A-Za-z_]\w*/g) || []) known.add(w);
  // ex.pre / ex.post : code fourni avant et après les lignes à écrire (par exemple les #include et le main)
  const given = { pre: false, post: false };
  const givenBox = (k, label, code) => {
    const d = h('details.lines-given', given[k] ? { open: true } : null, h('summary', label), UI.codeView(code.replace(/\n$/, ''), { lang: ex.lang }));
    d.addEventListener('toggle', () => { given[k] = d.open; });
    return d;
  };
  const showCode = () => {
    UI.clear(written);
    if (ex.pre) written.appendChild(givenBox('pre', 'Début du programme (fourni)', ex.pre));
    if (!lines.length) written.appendChild(h('p.muted', ex.pre ? 'Tes lignes apparaîtront ici, à la suite du code fourni.' : 'Ton programme apparaîtra ici, ligne après ligne.'));
    else written.appendChild(UI.codeView(lines.join('\n'), { lang: ex.lang }));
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
        const r = asm ? null : CC.exec([{ name: 'main.c', src: prog }], { stdin: ex.stdin || '', stdinClosed: true, seed: 3, echoInput: true, Wall: true, args: ex.args || [], until: ex.until });
        if (asm) area.appendChild(h('div.md', h('p', `Et voici ce qu'il affiche quand on l'exécute${ex.stdin ? ` (on tape : ${ex.stdin.replace(/\n/g, ', ')})` : ''} :`), h('pre.code.plain.term', G.RV.exec(prog, { input: UI.lines(ex.stdin) }).out)));
        else if (r.run) area.appendChild(h('div.md', h('p', 'Et voici ce qu\'il affiche quand on le compile et qu\'on l\'exécute :'), h('pre.code.plain.term', (r.run.terminal || '') + (r.run.shell ? r.run.shell + '\n' : ''))));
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
      const ok = lineMatches(st, v, asm);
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
      const slip = v.trim() ? smallSlip(st, v, known, asm) : null;
      if (slip) slips++; else errors++;
      let msg = 'Pas encore. ';
      for (const m of st.mistakes || []) if (new RegExp(m[0]).test(v)) { msg = m[1]; break; }
      if (msg === 'Pas encore. ') {
        if (slip) msg = slipText(slip, asm);
        else if (asm) msg += /;\s*$/.test(v) ? 'Pas de point-virgule en assembleur : une instruction par ligne.' : 'Relis la consigne : bonne instruction, bons registres, dans le bon ordre (la destination d\'abord) ?';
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

// les lignes tapées au clavier, en liste
UI.lines = (s) => (s ? String(s).replace(/\n$/, '').split('\n') : []);

/* sortie réelle d'un exercice « prédire » (le terminal, avec « Erreur de segmentation » etc.) */
UI.predictOut = function (ex) {
  if (ex.lang === 'asm') { const a = G.RV.exec(ex.code, { input: UI.lines(ex.stdin) }); return { r: { run: a.ok, build: a.build }, truth: a.out + (a.err ? '\n' + a.err.msg : '') }; }
  const r = CC.exec([{ name: 'main.c', src: ex.code }], { stdin: ex.stdin || '', stdinClosed: true, seed: 7, echoInput: false, Wall: true, args: ex.args || [], sched: ex.sched, until: ex.until });
  if (!r.run) return { r, truth: '' };
  let truth = ex.withErr ? r.run.terminal : r.run.stdout;
  if (r.run.shell) truth += (truth && !truth.endsWith('\n') ? '\n' : '') + r.run.shell;
  return { r, truth };
};

/* lance un test. t : {args, stdin, files, until (s simulées : programme sans fin), at: [[s, 'SIGUSR1' | f]], peers: [{name, src, stdin, delay}], sched} */
const peerProgs = new Map();
UI.runTest = function (ex, prog, t, sched) {
  const peers = (t.peers || []).map((q) => { if (!peerProgs.has(q.src)) { const b = CC.build([{ name: q.name.replace(/^.*\//, '') + '.c', src: q.src }], {}); if (!b.ok) console.error(b.text); peerProgs.set(q.src, b.prog); } return Object.assign({}, q, { prog: peerProgs.get(q.src) }); });
  const at = (t.at || []).map(([s, a]) => [s, typeof a === 'function' ? a : (k, p) => k.kill(k.term, p.pid, CC.SIGNUM[a])]);
  return CC.run(prog, { stdin: t.stdin || '', stdinClosed: t.stdinOpen !== true, args: t.args || [], progName: './' + (ex.file || 'main.c').replace(/\.c$/, ''), seed: t.seed || 11, echoInput: false, sched, until: t.until, at, peers, maxProcs: t.maxProcs, maxOut: t.maxOut,
    maxSteps: t.maxSteps || 1.5e6, maxMs: 3000, files: t.files ? Object.entries(t.files).map(([name, data]) => ({ name, data })) : [] });
};
const usesFork = (code) => /\b(fork|pthread_create)\s*\(/.test(code);
// une variable inutilisée n'empêche pas de valider l'exercice (le corrigé du prof en a)
const serious = (d) => !/-Wunused-(variable|but-set-variable)/.test(d.gcc || '');
const sortLines = (s) => s.split('\n').sort().join('\n');
// propreté : ni zombie, ni orphelin, ni blocage (sauf demande contraire)
UI.procIssues = function (ex, t, r) {
  const l = [], clean = t.clean !== undefined ? t.clean : ex.clean !== false;
  if (r.signal && t.sig !== r.signal.sig) l.push(`Le programme est tué par ${r.signal.sig} (${r.signal.shell}).`);
  // qui est bloqué : le père (s'il a des fils), un fils, ou un autre programme lancé dans un second terminal
  const comm = ((r.procs || []).find((q) => q.pid === r.pid) || {}).comm, pere = r.kevents.some((e) => e.type === 'fork' && e.pid === r.pid);
  const who = (b) => (b.main ? (pere ? 'Le père' : 'Ton programme') : b.comm && b.comm !== comm ? './' + b.comm : 'Un fils');
  if (r.deadlock && !t.endless) l.push('Blocage : plus aucun processus n\'avance. ' + r.blocked.slice(0, 3).map((b) => `${who(b)} (ligne ${b.waits[0] ? b.waits[0].line : '?'}) : ${b.waits[0] ? b.waits[0].desc : ''}.`).join(' '));
  else if (r.timeout && !t.endless) l.push(r.outputLimit ? 'Le programme affiche sans s\'arrêter : boucle infinie.' : 'Le programme ne se termine pas : boucle infinie ?');
  else if (r.why === 'time' && t.until && !t.endless) l.push('Le programme ne se termine pas.');
  if (clean && !t.until) {
    if (r.orphans.length) l.push(`${r.orphans.length} processus orphelin${r.orphans.length > 1 ? 's' : ''} : le père se termine avant son fils. Il manque un wait().`);
    const never = r.zombies.filter((q) => !r.orphans.includes(q));
    if (never.length) l.push(`${never.length} processus zombie${never.length > 1 ? 's' : ''} : un fils terminé que son père n'a pas attendu (il faut un wait() par fils).`);
  }
  return l;
};
// pourquoi un processus a planté (erreur de segmentation, SIGBUS…), et à quelle ligne
UI.crashText = function (r) {
  const l = [], comm = (r.procs || []).filter((q) => q.pid === r.pid).map((q) => q.comm)[0];
  for (const q of r.procs || []) {
    const t = q.trap, i = t && t.info;
    if (!i || t.kind === 'exit' || !(q.exit && q.exit.sig)) continue;
    const who = q.pid === r.pid ? 'Le programme' : q.comm === comm ? 'Un fils' : q.comm, n = i.site && i.site.loc && i.site.loc.line;
    const why = t.kind === 'bus' ? 'la zone partagée est trop petite (0 octet ?) : il manque ftruncate()'
      : t.kind === 'stack' ? 'récursion sans fin' : t.kind === 'fpe' ? 'division par zéro' : t.kind === 'abort' ? 'free() ou tas abîmé'
        : i.addr === -1 ? 'l\'adresse vaut MAP_FAILED, donc mmap() a échoué (affiche la raison avec perror)'
          : i.why === 'null' || i.why === 'callnull' ? 'un pointeur vaut NULL' : i.why === 'ro' || i.why === 'text' ? 'écriture dans une zone en lecture seule' : 'adresse invalide (pointeur non initialisé, ou qui n\'est pas à nous)';
    l.push(`${who} plante${n ? ` à la ligne ${n}` : ''} : ${why}.`);
  }
  // erreurs de mémoire et de synchronisation repérées par le simulateur (gcc, lui, ne dirait rien)
  for (const e of r.events || []) { const m = MEM[e.kind]; if (m && e.site && e.site.loc && e.site.loc.line) l.push(`Ligne ${e.site.loc.line} : ${m}.`); }
  return [...new Set(l)].slice(0, 4);
};
const MEM = {
  uninit: 'on lit une valeur qui n\'a jamais été initialisée', oob: 'on dépasse la fin d\'un tableau ou d\'une zone', uaf: 'on utilise une zone déjà libérée par free()',
  dangling: 'on utilise une variable locale d\'une fonction déjà terminée', scope: 'on utilise une variable d\'un bloc déjà terminé',
  semshared: 'ce sémaphore n\'est pas en mémoire partagée : après le fork, chaque processus a le sien', seminit: 'ce sémaphore est utilisé sans avoir été initialisé (sem_init)',
  mutex: 'ce mutex est déverrouillé par un thread qui ne l\'a pas verrouillé'
};
/* correction d'un exercice de code : compile le code avec les fichiers fournis, lance les tests (avec plusieurs
   ordonnancements s'il y a des fork), vérifie les exigences (ex.must) et les avertissements (ex.noWarnings).
   Un test : ce que UI.runTest accepte, plus {out | outRe | outSol, unordered, code, sig, check(r) → true ou message} */
function gradeExercise(ex, code) {
  if (ex.multi) return gradeMulti(ex, code);
  const file = ex.file || 'main.c';
  const files = [{ name: file, src: code }].concat(Object.entries(ex.files || {}).filter(([n]) => /\.[ch]$/.test(n) && n !== file && ex.link).map(([name, src]) => ({ name, src })));
  const b = CC.build(files, { Wall: true, Wextra: false, lm: true });
  const res = [];
  if (!b.ok) return { b, res, pass: 0, total: (ex.tests || []).length, reqFails: [], warns: [], allOk: false };
  const warns = b.diags.filter((d) => d.sev === 'warning');
  let pass = 0;
  const tests = (ex.tests || []).map((t) => t.outSol ? Object.assign({}, t, { out: UI.solutionOutput(ex, t) }) : t);
  for (const t of tests) {
    const scheds = t.scheds || ex.scheds || (usesFork(code) ? ['pere', 'fils', 'hasard'] : ['pere']);
    let r = null, ok = true, issues = [], got = '', remark = '';
    for (const sc of scheds) {
      r = UI.runTest(ex, b.prog, t, sc);
      got = r.stdout;
      issues = UI.procIssues(ex, t, r);
      const un = t.unordered !== undefined ? t.unordered : ex.unordered;
      const nm = (s) => (un ? sortLines(UI.normOut(s)) : UI.normOut(s));
      // t.alt : [{out, note}] : sortie tolérée (celle du corrigé, par exemple), avec une remarque
      if (t.out !== undefined && nm(got) !== nm(t.out)) { const a = (t.alt || []).find((x) => nm(got) === nm(x.out)); if (a) remark = a.note; else ok = false; }
      if (t.outRe && !new RegExp(t.outRe).test(got)) ok = false;
      if (t.code !== undefined && r.exitCode !== t.code) { ok = false; issues.push(`Code de retour obtenu : ${r.exitCode}, attendu : ${t.code}.`); }
      if (t.sig && !(r.signal && r.signal.sig === t.sig)) { ok = false; issues.push(`Le programme devait être tué par ${t.sig}.`); }
      if (r.internal) { ok = false; issues.push('Erreur interne du simulateur : ' + r.internal); }
      if (t.check) { let c; try { c = t.check(r, code); } catch (e) { c = 'Vérification impossible : ' + e.message; } if (c !== true) { ok = false; issues.push(c || 'Le comportement n\'est pas celui demandé.'); } }
      if (issues.length) ok = false;
      if (!ok) { issues.push(...UI.crashText(r)); r.schedName = sc; break; }
    }
    if (ok) pass++;
    // struct sigaction jamais mise à zéro : ça passe ici, mais pas toujours sur une vraie machine (signalé une fois)
    if (ok && !remark && r.events.some((e) => e.kind === 'sigaction') && !res.some((x) => x.remark)) remark = UI.SIG_ZERO;
    res.push({ t, r, ok, got, issues, remark: ok ? remark : '' });
  }
  // exigences sur le code (ex. utiliser une fonction) : [regexp, message] ; regexp précédée de « ! » : interdit
  const reqFails = [], bare = code.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
  for (const m of ex.must || []) { const no = m[0][0] === '!'; if (new RegExp(no ? m[0].slice(1) : m[0], 'm').test(bare) === no) reqFails.push(m[1]); }
  const total = tests.length;
  const allOk = pass === total && !reqFails.length && !(ex.noWarnings && warns.some(serious));
  return { b, res, pass, total, reqFails, warns, allOk };
}
/* exercice en plusieurs programmes (ex.multi : ['alice.c', 'bob.c']) : code = {fichier: texte}. Chaque programme a son terminal.
   Un test : {main: 'alice.c', args, stdin, peers: [{file: 'bob.c', stdin, delay}], out, outRe, peerOut: {'bob.c': …}, peerRe, until, check} */
function gradeMulti(ex, codes) {
  const progs = {}, res = [], reqFails = [];
  let warns = [], text = '', ok = true;
  for (const f of ex.multi) {
    const b = CC.build([{ name: f, src: codes[f] || '' }], { Wall: true });
    if (b.text) text += b.text + '\n';
    if (!b.ok) ok = false; else { progs[f] = b.prog; warns = warns.concat(b.diags.filter((d) => d.sev === 'warning')); }
  }
  const b = { ok, text };
  if (!ok) return { b, res, pass: 0, total: ex.tests.length, reqFails, warns: [], allOk: false };
  const nm = (f) => './' + f.replace(/\.c$/, '');
  for (const t of ex.tests) {
    const main = t.main || ex.multi[0], issues = [];
    const at = (t.at || []).map(([s, a]) => [s, typeof a === 'function' ? a : (k, p) => k.kill(k.term, p.pid, CC.SIGNUM[a])]);
    const r = CC.run(progs[main], { progName: nm(main), args: t.args || [], stdin: t.stdin || '', stdinClosed: t.stdinOpen !== true, seed: 11, echoInput: false, sched: 'hasard', until: t.until, at, maxSteps: 2e6, maxMs: 4000,
      peers: (t.peers || []).map((q) => Object.assign({}, q, { name: nm(q.file), prog: progs[q.file], stdinClosed: q.stdinOpen !== true })) });
    let good = true;
    const bad = (m) => { good = false; if (m) issues.push(m); };
    if (r.internal) bad('Erreur interne du simulateur : ' + r.internal);
    if (!t.endless && (r.deadlock || (r.why === 'time' && t.until))) bad('Blocage : ' + (r.blocked.slice(0, 3).map((x) => `${x.comm || 'un processus'} (ligne ${x.waits[0] ? x.waits[0].line : '?'}) : ${x.waits[0] ? x.waits[0].desc : ''}`).join(' ; ') || 'un des programmes ne se termine pas') + '.');
    else if (r.timeout && !t.endless) bad(r.outputLimit ? 'Un programme affiche sans s\'arrêter.' : 'Un programme ne se termine pas : boucle infinie ?');
    if (r.signal && !t.sig) bad(`${nm(main)} est tué par ${r.signal.sig}.`);
    const outs = { [main]: r.stdout };
    for (const q of r.peers) outs[q.name.slice(2) + '.c'] = q.stdout;
    if (t.out !== undefined && UI.normOut(r.stdout) !== UI.normOut(t.out)) bad();
    if (t.outRe && !new RegExp(t.outRe).test(r.stdout)) bad();
    for (const [f, o] of Object.entries(t.peerOut || {})) if (UI.normOut(outs[f] || '') !== UI.normOut(o)) bad(`${nm(f)} n'affiche pas ce qui est attendu.`);
    if (t.check) { let c; try { c = t.check(r, codes, outs); } catch (e) { c = 'Vérification impossible : ' + e.message; } if (c !== true) bad(c || 'Le comportement n\'est pas celui demandé.'); }
    if (!good) issues.push(...UI.crashText(r));
    res.push({ t, r, ok: good, got: r.stdout, issues });
  }
  const bare = ex.multi.map((f) => codes[f] || '').join('\n').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
  for (const m of ex.must || []) { const no = m[0][0] === '!'; if (new RegExp(no ? m[0].slice(1) : m[0], 'm').test(bare) === no) reqFails.push(m[1]); }
  const pass = res.filter((x) => x.ok).length, total = ex.tests.length;
  return { b, res, pass, total, reqFails, warns, allOk: pass === total && !reqFails.length && !(ex.noWarnings && warns.some(serious)) };
}
const SCHED_FR = { pere: 'le père passe d\'abord après le fork', fils: 'le fils passe d\'abord après le fork', hasard: 'ordre d\'exécution au hasard' };
UI.SIG_ZERO = 'écris `struct sigaction sig = {0};`. Sans le `= {0}`, les autres champs contiennent n\'importe quoi : sur une vraie machine, il arrive que la routine ne marche qu\'une seule fois, et que le signal suivant tue le programme.';
UI.gradeExercise = gradeExercise;

/* programme complet (ou chasse au bug) vérifié par des tests */
R.code = function (ex, done, ctx) {
  const st = Store().state.ex[ex.id];
  const multi = ex.multi;
  const start = (n) => (multi ? (ex.starter || {})[n] || '' : ex.starter || '');
  const saved = multi ? (st && st.files && st.files[multi[0]]) : st && st.code;
  const el = h('div.ex-code');
  const left = h('div.ex-statement', h('div.md', { html: UI.md(ex.q) }));
  if (ex.example) left.appendChild(h('div.md', { html: UI.md('**Exemple d\'exécution :**\n```term\n' + ex.example + '\n```') }));
  const file = multi ? multi[0] : ex.file || 'main.c';
  // ex.run : commande d'exécution (ex. « ./main kayak » ou « ./main < mots.txt »), après la compilation
  // ex.runCmd : commande complète (projet en plusieurs fichiers : « gcc main.c stats.c -o notes && ./notes »)
  const runCmd = ex.runCmd || (ex.run ? `gcc -Wall ${file} -o ${file.replace(/\.c$/, '')} && ${ex.run}` : undefined);
  const extra = Object.assign({}, ex.files);
  if (multi) for (const n of multi) extra[n] = st && st.files && st.files[n] != null ? st.files[n] : start(n);
  const ws = new Workspace({ file, files: multi, code: saved != null ? saved : start(file), tests: true, extraFiles: extra, runCmd, terms: ex.terms || (multi && multi.map((n) => n[0].toUpperCase() + n.slice(1).replace(/\.c$/, ''))), args: (ex.run || '').trim().split(/\s+/).slice(1).filter((x) => !/^[<>|&]/.test(x)), stdin: ex.stdin, showSteps: !multi, simple: UI.isIntro(ex.id), onChange: (v, n) => { if (multi) Store().saveFile(ex.id, n, v); else Store().saveCode(ex.id, v); }, paper: ctx && ctx.paper });
  const myCode = () => (multi ? ws.codes : ws.code), codeText = () => (multi ? Object.entries(ws.codes).map(([n, c]) => `/* ===== ${n} ===== */\n${c}`).join('\n') : ws.code);
  const solView = () => (multi ? multi.map((n) => h('div', h('div.test-l', n), UI.codeView(ex.solution[n]))) : [UI.codeView(ex.solution)]);
  if (ex.run || ex.runCmd) ws.runBtn.title = 'Compiler puis lancer : ' + (ex.runCmd || ex.run) + ' (Ctrl+Entrée)';
  // mode papier : pas de couleurs, et pas d'exécution ni de mémoire avant d'avoir rendu sa copie (comme à l'examen)
  const paper = !!(ctx && ctx.paper);
  let locked = paper;
  const checkLabel = h('span', paper ? 'Rendre ma copie' : 'Vérifier');
  const checkBtn = h('button.btn.btn-primary', { onclick: () => check() }, UI.icon('check'), checkLabel);
  if (paper) {
    ws.runBtn.style.display = 'none';
    if (ws.tabs.steps) ws.tabs.steps.b.style.display = 'none';
    ws.run = () => { if (!locked) Workspace.prototype.run.call(ws); };
    left.prepend(h('div.callout.callout-paper', h('div.callout-t', 'Mode papier'),
      h('p', 'Comme à l\'examen : écris tout le programme sans le compiler, relis-le, puis rends ta copie. Ensuite, tu pourras l\'exécuter et le corriger.'),
      h('button.btn.btn-small', { onclick: () => { const e = Store().state.ex[ex.id] || (Store().state.ex[ex.id] = { tries: 0, best: 0, hints: 0, t: 0 }); e.paperOff = true; Store().changed(); done(false, true); } }, 'Revenir à l\'éditeur normal pour cet exercice')));
  }
  const unlock = () => {
    if (!locked) return;
    locked = false;
    ws.runBtn.style.display = '';
    if (ws.tabs.steps) ws.tabs.steps.b.style.display = '';
    checkLabel.textContent = 'Vérifier';
  };
  ws.actions.appendChild(checkBtn);
  ws.actions.appendChild(h('button.btn.btn-icon', { title: 'Revenir au code de départ', onclick: () => { if (confirmBox(ws.el, 'Effacer ton code et revenir au code de départ ?', () => { if (multi) { for (const n of multi) { ws.fs.put(n, { text: start(n) }); Store().saveFile(ex.id, n, start(n)); } ws.ed.value = start(ws.file); } else { ws.code = ex.starter || ''; Store().saveCode(ex.id, ws.code); } })) { /* rien */ } } }, UI.icon('reset')));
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
      cbox.appendChild(h('button.btn', { onclick: () => UI.claudeHelp(cbox, { id: ex.id, title: ex.title, statement: ex.q, code: codeText(), feedback: lastFeedback }) }, UI.icon('spark'), 'Demander à Claude'));
      hintBox.appendChild(cbox);
      if (ex.solution) hintBox.appendChild(h('details.solution', h('summary', ex.prof ? 'Voir la solution (version du corrigé du prof)' : 'Voir une solution'), solView(), ex.solExpl ? h('div.md', { html: UI.md(ex.solExpl) }) : ''));
    }
  };
  renderHints();
  if (!(ctx && ctx.noHints)) left.appendChild(hintBox);
  el.appendChild(h('div.ex-split', left, ws.el));
  let lastFeedback = '';
  const check = () => {
    unlock();
    ws.tab('tests');
    setTimeout(() => ws.reveal(), 0);
    UI.clear(ws.testsEl);
    const g = gradeExercise(ex, myCode());
    const { b, res, pass, total, reqFails, warns, allOk } = g;
    lastFeedback = b.text || '';
    if (!b.ok) {
      ws.testsEl.appendChild(h('div.fb-ko', 'Le programme ne compile pas. Lis le message de gcc ci-dessous (la première erreur est la plus importante).'));
      ws.testsEl.appendChild(h('pre.code.plain', b.text));
      Store().record(ex.id, 0, ex.skills || [], { kind: 'code', code: multi ? null : ws.code, hints: shown });
      return;
    }
    // tous les tests passent : l'exercice est validé ; les indices lus baissent seulement le score (la maîtrise)
    const score = (total ? pass / total : 1) * (reqFails.length ? 0.7 : 1) * (ex.noWarnings && warns.some(serious) ? 0.8 : 1) * (shown ? Math.max(0.6, 1 - 0.1 * shown) : 1);
    ws.testsEl.appendChild(h('div.fb-' + (allOk ? 'ok' : 'ko'), allOk ? `Bravo, tous les tests passent (${pass}/${total}) !` : `${pass} test${pass > 1 ? 's' : ''} sur ${total} réussi${pass > 1 ? 's' : ''}.`));
    if (warns.length) ws.testsEl.appendChild(h('div.fb-warn', `gcc affiche ${warns.length} avertissement${warns.length > 1 ? 's' : ''} : lis-le${warns.length > 1 ? 's' : ''} (terminal), un avertissement cache souvent un vrai bug.`));
    for (const m of reqFails) ws.testsEl.appendChild(h('div.fb-ko.md', { html: UI.md(m) }));
    res.forEach((x, i) => {
      const row = h('details.test' + (x.ok ? '.ok' : '.ko'), x.remark || (!x.ok && !res.slice(0, i).some((y) => !y.ok)) ? { open: true } : null,
        h('summary', h('span.test-dot'), `Test ${i + 1}${x.t.name ? ' — ' + x.t.name : ''}`, x.ok ? '' : ' : échec'));
      if (x.t.stdin) row.appendChild(h('div.test-l', 'Entrée tapée : ', h('code', x.t.stdin.replace(/\n/g, '⏎ '))));
      if (x.t.args && x.t.args.length) row.appendChild(h('div.test-l', 'Arguments : ', h('code', x.t.args.join(' '))));
      if (x.t.note) row.appendChild(h('div.test-l', x.t.note));
      for (const m of x.issues) row.appendChild(h('div.fb-ko', m));
      if (x.remark) row.appendChild(h('div.fb-warn.md', { html: UI.md('**Accepté, mais…** ' + x.remark) }));
      if (!x.ok && x.r.schedName && usesFork(codeText())) row.appendChild(h('div.test-l', `Exécution testée : ${SCHED_FR[x.r.schedName]}.`));
      row.appendChild(h('div.test-cols', h('div', h('div.test-l', multi ? './' + (x.t.main || multi[0]).replace(/\.c$/, '') + ' affiche' : 'Sortie obtenue'), h('pre.code.plain', (x.got || '') + (x.r.shell ? '\n' + x.r.shell : '') + (x.r.timeout ? '\n[arrêté]' : '') || '(rien)')),
        x.t.out !== undefined ? h('div', h('div.test-l', 'Sortie attendue' + ((x.t.unordered !== undefined ? x.t.unordered : ex.unordered) ? ' (ordre des lignes libre)' : '')), h('pre.code.plain', x.t.out)) : x.t.want ? h('div', h('div.test-l', 'Attendu'), h('div.md', { html: UI.md(x.t.want) })) : ''));
      for (const q of x.r.peers || []) row.appendChild(h('div', h('div.test-l', 'Dans l\'autre terminal, ' + q.name + ' affiche'), h('pre.code.plain', q.text || '(rien)')));
      ws.testsEl.appendChild(row);
    });
    lastFeedback = (b.text || '') + '\n' + res.map((x, i) => `Test ${i + 1} ${x.ok ? 'OK' : 'ÉCHEC'} — entrée ${JSON.stringify(x.t.stdin || '')} — obtenu ${JSON.stringify(x.got)}${x.t.out !== undefined ? ' — attendu ' + JSON.stringify(x.t.out) : ''}${x.issues.length ? ' — ' + x.issues.join(' ') : ''}`).join('\n') + (reqFails.length ? '\n' + reqFails.join('\n') : '');
    Store().record(ex.id, allOk ? score : Math.min(score, 0.7), ex.skills || [], { kind: paper ? 'paper' : 'code', code: multi ? null : ws.code, hints: shown, validated: allOk });
    if (allOk && shown) ws.testsEl.appendChild(h('p.muted', `Exercice validé. Tu as lu ${shown} indice${shown > 1 ? 's' : ''} : ta maîtrise de la notion augmente un peu moins que sans aide, rien de plus.`));
    if (allOk) {
      const foot = h('div.ex-foot', h('button.btn.btn-primary', { onclick: () => done(true) }, 'Exercice suivant', UI.icon('next')));
      if (ex.after) ws.testsEl.appendChild(h('div.md', { html: UI.md(ex.after) }));
      if (ex.solution) ws.testsEl.appendChild(h('details.solution', h('summary', ex.prof ? 'Comparer avec la version du corrigé du prof' : 'Comparer avec une solution type'), solView(), ex.solExpl ? h('div.md', { html: UI.md(ex.solExpl) }) : ''));
      ws.testsEl.appendChild(foot);
    }
  };
  return el;
};

/* exercice dans le terminal : objectifs à atteindre en tapant des commandes */
// commandes d'une solution : « {prog} » est le PID de prog, « @… » une action (touche, bouton, terminal)
const ACT = { '@c': 'Ctrl+C', '@z': 'Ctrl+Z', '@d': 'Ctrl+D', '@skip': '(Avancer de 10 s)', '@run': '(bouton Exécuter)', '@+': '(bouton + : nouveau terminal)' };
const shSol = (l) => l.map((c) => (typeof c !== 'string' ? null : ACT[c] || (/^@\d$/.test(c) ? `(dans le terminal ${c[1]})` : /^@/.test(c) ? null : c.replace(/\{[^}]*\}/g, 'PID')))).filter((x) => x).join('\n');
R.shell = function (ex, done) {
  const el = h('div.ex-shell');
  const left = h('div.ex-statement', h('div.md', { html: UI.md(ex.q) }));
  const goals = ex.goals.map((g) => ({ g, ok: false, el: h('li.goal', h('span.goal-box'), h('span', { html: UI.md(g.text).replace(/^<p>|<\/p>$/g, '') })) }));
  left.appendChild(h('div.goals-t', 'Objectifs'));
  left.appendChild(h('ul.goals', goals.map((x) => x.el)));
  const fin = h('div');
  left.appendChild(fin);
  const st = Store().state.ex[ex.id];
  const file = ex.edit || (ex.editFiles && ex.editFiles[0]) || Object.keys(ex.files || {}).find((n) => /\.c$/.test(n)) || 'main.c';
  const files = Object.assign({}, ex.files);
  // plusieurs fichiers modifiables (alice.c, bob.c) : on retrouve ce que l'étudiant avait écrit
  if (ex.editFiles && st && st.files) for (const [n, t] of Object.entries(st.files)) if (ex.editFiles.includes(n)) files[n] = t;
  const ctx = { history: [], data: {} };
  const ws = new Workspace({ file, extraFiles: files, files: ex.editFiles, terms: ex.terms, runCmd: ex.runCmd, noFile: !ex.files && !ex.starter, simple: UI.isIntro(ex.id), code: ex.editFiles ? files[file] || '' : st && st.code != null && !ex.noEditor ? st.code : files[file] || '', showSteps: !!ex.steps,
    onChange: (v, name) => { if (ex.editFiles) Store().saveFile(ex.id, name, v); else Store().saveCode(ex.id, v); }, onEvent: (ev) => {
    if (ev.type !== 'kernel' || ev.e.type !== 'spawn') ctx.history.push(ev);
    if (ctx.history.length > 3000) ctx.history.splice(0, 1000);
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
  ctx.ws = ws;
  if (ex.hints && ex.hints.length) {
    let shown = 0; const hb = h('div.hints');
    const rh = () => { UI.clear(hb); ex.hints.slice(0, shown).forEach((t, i) => hb.appendChild(h('div.hint.md', { html: UI.md(`**Indice ${i + 1}/${ex.hints.length} :** ` + t) }))); if (shown < ex.hints.length) hb.appendChild(h('button.btn', { onclick: () => { shown++; rh(); } }, UI.icon('bulb'), shown ? 'Indice suivant' : 'Un indice ?')); else if (ex.sol) hb.appendChild(h('details.solution', h('summary', 'Voir les commandes'), h('pre.code.plain', shSol(ex.sol)))); };
    rh(); left.appendChild(hb);
  }
  if (ex.noRunButton) ws.runBtn.style.display = 'none';
  if (ex.noEditor) ws.el.classList.add('ws-noeditor');
  if (ex.editFiles) ws.actions.appendChild(h('button.btn.btn-icon', { title: 'Revenir aux fichiers de départ', onclick: () => { confirmBox(ws.el, 'Effacer tes modifications et revenir aux fichiers de départ ?', () => {
    for (const n of ex.editFiles) ws.fs.put(n, { text: (ex.files || {})[n] || '' });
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
