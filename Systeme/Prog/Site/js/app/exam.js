/* Révisions Systèmes : examens blancs (sujet chronométré, sur « papier »), correction automatique et auto-évaluation,
   puis test de saut d'un chapitre. Sortes de questions : code (C), asm (RISC-V), calc (conversions), text (à rédiger). */
(function (G) {
'use strict';
const UI = G.UI, CC = G.CC;
const h = UI.h;
const S = UI.Store;
const OPTS = { Wall: true, lm: true };

const EXAMS = () => G.CONTENT_EXAMS || [];
const examById = (id) => EXAMS().find((e) => e.id === id);
const allQ = (e) => e.parts.flatMap((p) => p.questions);
const partOf = (e, q) => e.parts.find((p) => p.questions.includes(q));
const qById = (e, id) => allQ(e).find((q) => q.id === id);
const fmtPts = (x) => (Math.round(x * 100) / 100).toString().replace('.', ',');
const fmtTime = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); const hh = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = String(s % 60).padStart(2, '0'); return hh ? `${hh}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`; };
const fmtDur = (ms) => { const m = Math.round(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };

function est(id) {
  const all = S.state.exams || (S.state.exams = {});
  return all[id] || (all[id] = { attempts: [] });
}

/* ---------- analyse du code de la copie ---------- */
const stripComments = (s) => String(s || '').replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/\/\/[^\n]*/g, '');
// une définition : en début de ligne, un type puis le nom, les paramètres et l'accolade (« int f(…) {», « char *g(…)\n{ »)
const defines = (src, name) => new RegExp('(^|\\n)[ \\t]*[a-zA-Z_][\\w \\t*]*[\\s*]' + name + '\\s*\\([^;{}=]*\\)\\s*\\{').test(stripComments(src));
const calls = (src, name) => new RegExp('\\b' + name + '\\s*\\(').test(stripComments(src));

// en-tête d'une unité de compilation : l'énoncé (#include, structures) et les prototypes des fonctions appelées mais pas définies
function header(e, q, src) {
  const pre = q.prelude || (partOf(e, q) || {}).prelude || '';
  const protos = Object.entries(e.protos || {}).filter(([n]) => calls(src, n) && !defines(src, n)).map(([, p]) => p);
  return pre + (protos.length ? '\n' + protos.join('\n') + '\n' : '');
}

// les fonctions des questions précédentes : celles de l'étudiant si elles passaient tous leurs tests, sinon celles du corrigé
function depSource(e, q, answer, ctx) {
  let acc = '';
  for (const id of q.deps || []) {
    const d = qById(e, id);
    if (!d) continue;
    if ((d.defs || []).every((n) => defines(answer, n) || defines(acc, n))) continue;
    const r = ctx && ctx.results && ctx.results[id];
    const own = r && r.testsAll && ctx.answers && ctx.answers[id];
    acc += (own ? ctx.answers[id] : d.solution) + '\n';
  }
  return acc;
}

function buildFor(e, q, answer, test, depsSrc) {
  if (q.mode === 'program') {
    if (test && test.renameMain) return CC.build([{ name: 'rename.h', src: '#include <stdio.h>\n#include <stdlib.h>\n#define main main_etudiant\n' }, { name: 'copie.c', src: answer + '\n#undef main\n' + test.main, pre: ['rename.h'] }], OPTS);
    return CC.build([{ name: 'copie.c', src: answer }], OPTS);
  }
  const src = answer + '\n' + (test ? test.main : '');
  const files = [{ name: 'sujet.h', src: header(e, q, src) }, { name: 'copie.c', src, pre: ['sujet.h'] }];
  if (depsSrc) files.push({ name: 'deps.h', src: header(e, q, depsSrc) }, { name: 'deps.c', src: '#include "deps.h"\n' + depsSrc, quiet: true });
  return CC.build(files, OPTS);
}

// programme complet en un seul fichier (pour le bac à sable)
function wholeProgram(e, q, answer, test, ctx) {
  if (q.mode === 'program') return test && test.renameMain ? '#define main main_etudiant\n' + answer + '\n#undef main\n' + test.main : answer;
  const deps = depSource(e, q, answer, ctx);
  const pre = q.prelude || (partOf(e, q) || {}).prelude || '';
  return pre + (deps ? '\n/* ---- fonctions des questions précédentes ---- */\n' + deps : '') + '\n/* ---- ta copie ---- */\n' + answer + (test && test.main ? '\n/* ---- main de test ---- */\n' + test.main : '');
}

const asEx = (q) => ({ file: 'copie.c', clean: q.clean, unordered: q.unordered, scheds: q.scheds });

// sortie attendue calculée avec le corrigé
const solCache = new Map();
function solOut(e, q, t) {
  const k = e.id + '/' + q.id + '/' + q.tests.indexOf(t);
  if (!solCache.has(k)) {
    const b = buildFor(e, q, q.solution, t, depSource(e, q, q.solution, null));
    solCache.set(k, b.ok ? UI.runTest(asEx(q), b.prog, t, 'pere').stdout : '(le corrigé ne compile pas)');
  }
  return solCache.get(k);
}

/* ---------- correction d'une question de code ---------- */
function gradeCode(e, q, answer, ctx) {
  const res = { kind: 'code', tests: [], crit: [], frac: 0, testsAll: false };
  answer = answer || '';
  if (!stripComments(answer).trim() || stripComments(answer).trim() === stripComments(q.starter || '').trim()) { res.empty = true; return res; }
  const missing = (q.defs || []).filter((n) => !defines(answer, n));
  if (missing.length) { res.missing = missing; return res; }
  const depsSrc = q.mode === 'functions' ? depSource(e, q, answer, ctx) : '';
  const nLines = answer.split('\n').length;
  const builds = new Map();
  const get = (t) => {
    const k = q.mode === 'functions' || t.renameMain ? t.main : '';
    if (!builds.has(k)) builds.set(k, buildFor(e, q, answer, k ? t : null, depsSrc));
    return builds.get(k);
  };
  for (const t of q.tests) {
    const b = get(t);
    if (!b.ok) {
      res.tests.push({ t, ok: false, noBuild: true });
      if (!res.buildText) {
        res.buildText = b.text || 'Erreur à l\'édition de liens.';
        const d = (b.diags || []).find((x) => x.sev === 'error');
        res.errInTest = !d || d.file !== 'copie.c' || d.line > nLines;
      }
      continue;
    }
    const ex = asEx(q), un = t.unordered !== undefined ? t.unordered : q.unordered;
    const nm = (x) => (un ? UI.normOut(x).split('\n').sort().join('\n') : UI.normOut(x));
    const want = t.outSol ? solOut(e, q, t) : t.out;
    let ok = true, r = null, got = '', issues = [];
    for (const sc of t.scheds || q.scheds || (/\b(fork|pthread_create)\s*\(/.test(answer) ? ['pere', 'fils', 'hasard'] : ['pere'])) {
      r = UI.runTest(ex, b.prog, t, sc);
      got = r.stdout || '';
      issues = UI.procIssues(ex, t, r);
      if (want !== undefined && nm(got) !== nm(want)) ok = false;
      if (t.outRe && !new RegExp(t.outRe).test(got)) ok = false;
      if (t.code !== undefined && r.exitCode !== t.code) ok = false;
      if (r.internal) ok = false;
      if (t.check) { let c; try { c = t.check(r, answer); } catch (err) { c = false; } if (c !== true) { ok = false; if (c) issues.push(c); } }
      if (issues.length) ok = false;
      if (!ok) { issues.push(...UI.crashText(r)); break; }
    }
    res.tests.push({ t, ok, got, want, un, issues, sigRaz: r.events.some((e) => e.kind === 'sigaction'), exitCode: r.exitCode, crash: r.shell || (r.timeout ? '[arrêté : trop long, boucle infinie ?]' : ''), peers: r.peers });
  }
  if (res.tests.some((x) => x.ok && x.sigRaz)) res.note = UI.SIG_ZERO;
  // avertissements de gcc dans la copie elle-même
  const b0 = builds.values().next().value;
  if (b0 && b0.ok) res.warns = (b0.diags || []).filter((d) => d.sev === 'warning' && d.file === 'copie.c' && d.line <= nLines).map((d) => `copie.c:${d.line}:${d.col}: warning: ${d.gcc}`);
  // la grille : « alone » = point de méthode, accordé même si aucun test ne passe (à condition que la copie compile)
  const anyPass = res.tests.some((x) => x.ok), built = res.tests.some((x) => !x.noBuild);
  const code = stripComments(answer);
  for (const c of q.crit || []) { const m = new RegExp(c.re, 'm').test(code); res.crit.push({ c, ok: (anyPass || (c.alone && built)) && (c.not ? !m : m) }); }
  const tw = q.tests.reduce((s, t) => s + (t.w || 1), 0), cw = (q.crit || []).reduce((s, c) => s + c.w, 0);
  const got = res.tests.reduce((s, x) => s + (x.ok ? (x.t.w || 1) : 0), 0) + res.crit.reduce((s, x) => s + (x.ok ? x.c.w : 0), 0);
  res.frac = got / (tw + cw);
  res.testsAll = res.tests.length > 0 && res.tests.every((x) => x.ok);
  return res;
}

// programme en assembleur : tests, puis la même grille de méthode que pour le C
function gradeAsmQ(q, answer) {
  const src = UI.asmBare(answer || ''), res = { kind: 'asm', tests: [], crit: [], frac: 0 };
  if (!src.trim() || src.trim() === UI.asmBare(q.starter || '').trim()) { res.empty = true; return res; }
  const g = UI.gradeAsm(q, answer);
  if (!g.b.ok) { res.asmErrors = g.b.errors; return res; }
  res.asm = g.res;
  const any = g.pass > 0;
  for (const c of q.crit || []) { const m = new RegExp(c.re, 'm').test(src); res.crit.push({ c, ok: (any || c.alone) && (c.not ? !m : m) }); }
  const tw = q.tests.reduce((s, t) => s + (t.w || 1), 0), cw = (q.crit || []).reduce((s, c) => s + c.w, 0);
  res.frac = (g.res.reduce((s, x) => s + (x.ok ? x.t.w || 1 : 0), 0) + res.crit.reduce((s, x) => s + (x.ok ? x.c.w : 0), 0)) / (tw + cw);
  return res;
}
// calculs : une réponse par ligne, toutes comptent autant (sauf item.w)
function gradeCalc(q, answer) {
  const a = Array.isArray(answer) ? answer : [], rows = q.items.map((x, i) => (UI.calcEmpty(a[i]) ? { x, v: '', ok: false, empty: true } : Object.assign({ x, v: a[i] }, G.NUM.check(x, a[i]))));
  const w = (r) => r.x.w || 1;
  return { kind: 'calc', rows, empty: rows.every((r) => r.empty), frac: rows.reduce((s, r) => s + (r.ok ? w(r) : 0), 0) / rows.reduce((s, r) => s + w(r), 0) };
}
const gradeQ = (e, q, answer, ctx) => (q.kind === 'asm' ? gradeAsmQ(q, answer) : q.kind === 'calc' ? gradeCalc(q, answer) : gradeCode(e, q, answer, ctx));

// toutes les questions, dans l'ordre (les dépendances d'abord)
function gradeAll(e, answers) {
  const ctx = { results: {}, answers };
  for (const q of allQ(e)) if (q.kind !== 'text') ctx.results[q.id] = gradeQ(e, q, answers[q.id], ctx);
  return ctx.results;
}

// distance d'édition (pour « corriger une faute de frappe »), plafonnée
function editDistance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let s = 0;
  while (s < a.length && s < b.length && a[s] === b[s]) s++;
  let ea = a.length, eb = b.length;
  while (ea > s && eb > s && a[ea - 1] === b[eb - 1]) { ea--; eb--; }
  a = a.slice(s, ea); b = b.slice(s, eb);
  if (a.length > 300 || b.length > 300) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
const FIX_MAX = 12, FIX_FACTOR = 0.75;

/* ---------- note ---------- */
function qFrac(att, q) {
  if (q.kind === 'text') {
    const sel = (att.self || {})[q.id];
    return sel ? sel.filter(Boolean).length / q.rubric.length : 0;
  }
  const a = (att.auto || {})[q.id] || 0;
  const f = (att.fixes || {})[q.id];
  return Math.max(a, f ? f.frac : 0);
}
function score(e, att) {
  let sum = 0, bonus = 0;
  for (const q of allQ(e)) { const p = qFrac(att, q) * q.pts; if (q.bonus) bonus += p; else sum += p; }
  return { total: Math.min(20, sum + bonus), base: sum, bonus };
}
const pendingSelf = (e, att) => allQ(e).filter((q) => q.kind === 'text' && !(att.self || {})[q.id]);

/* ---------- état de la page ---------- */
let ticker = null;
const detailCache = new Map(); // tentative → résultats détaillés (recalculés si absents)
function leave() { if (ticker) { clearInterval(ticker); ticker = null; } }

/* ---------- liste des examens ---------- */
const SCOPES = [['mix', 'Les deux matières'], ['intro', 'Introduction Système'], ['prog', 'Programmation Système']];
function listPage(main) {
  const page = h('div.page');
  page.appendChild(h('h1', 'Examens blancs'));
  page.appendChild(h('p.lead', 'Il n\'y a pas d\'annale de ces cours dans le dépôt : ces sujets sont inventés à partir des TD, des corrigés du prof et du cours. Conditions d\'examen : 1 h 30, sur « papier » (pas de couleurs, pas de compilation, pas d\'indices). Quand tu rends ta copie, elle est corrigée tout de suite : tests pour les programmes, étapes détaillées pour les calculs.'));
  let scope = null;
  for (const e of EXAMS().slice().sort((x, y) => SCOPES.findIndex((z) => z[0] === (x.scope || 'prog')) - SCOPES.findIndex((z) => z[0] === (y.scope || 'prog')))) {
    if ((e.scope || 'prog') !== scope) { scope = e.scope || 'prog'; page.appendChild(h('h2.exam-part', SCOPES.find((z) => z[0] === scope)[1])); }
    const st = est(e.id);
    const qs = allQ(e);
    const best = st.attempts.length ? Math.max(...st.attempts.map((a) => score(e, a).total)) : null;
    const card = h('div.card.exam-card',
      h('div.card-t', e.title),
      h('p.muted', e.summary),
      h('p.exam-meta', `Durée : ${fmtDur(e.duration * 60000)} · ${qs.length} questions · noté sur 20` + (qs.some((q) => q.bonus) ? ' (+ bonus)' : '') + (best != null ? ` · meilleure note : ${fmtPts(best)} / 20` : '') + (st.attempts.length ? ` · ${st.attempts.length} tentative${st.attempts.length > 1 ? 's' : ''}` : '')));
    const row = h('div.row');
    if (st.draft) {
      const left = st.draft.timed ? e.duration * 60000 - (Date.now() - st.draft.start) : null;
      row.appendChild(h('a.btn.btn-primary', { href: '#examen-' + e.id }, UI.icon('play'), st.draft.timed ? `Reprendre (il reste ${fmtTime(Math.max(0, left))})` : 'Reprendre'));
    } else {
      row.appendChild(h('button.btn.btn-primary', { onclick: () => start(e, true) }, UI.icon('exam'), 'Commencer (chronométré)'));
      row.appendChild(h('button.btn', { onclick: () => start(e, false) }, 'S\'entraîner sans chrono'));
    }
    if (st.attempts.length) row.appendChild(h('a.btn', { href: '#examen-' + e.id + (st.draft ? '.' + (st.attempts.length - 1) : '') }, UI.icon('check'), 'Dernière correction'));
    card.appendChild(row);
    page.appendChild(card);
  }
  page.appendChild(h('div.card', h('div.card-t', 'Comment c\'est corrigé'),
    h('ul.plain',
      h('li', 'Questions de programmation : ta copie est compilée et exécutée avec plusieurs ordres d\'exécution (père d\'abord, fils d\'abord, au hasard) ; un zombie, un orphelin ou un blocage fait échouer le test. Des points de méthode récompensent les bonnes idées (les bons appels, au bon endroit) même si le programme n\'est pas tout à fait juste. Une question qui ne compile pas vaut 0, comme une copie illisible… mais tu peux ensuite corriger une petite faute de frappe et récupérer 75 % des points.'),
      h('li', 'Calculs (binaire, IEEE 754, UTF-8…) : chaque réponse compte ; la correction montre toutes les étapes. Assembleur : ton programme est exécuté et testé, comme pour le C.'),
      h('li', 'Questions « à rédiger » : tu compares ta réponse au corrigé et tu coches ce qu\'elle contient.'),
      h('li', 'Quand une question utilise les fonctions des précédentes, ce sont les tiennes si elles étaient justes, sinon celles du corrigé : une erreur n\'est comptée qu\'une fois.'),
      h('li', 'Chaque note compte dans ta maîtrise des notions concernées.'))));
  main.appendChild(page);
}

function start(e, timed) {
  const st = est(e.id);
  st.draft = { start: Date.now(), timed, answers: {} };
  for (const q of allQ(e)) if (q.kind === 'code' || q.kind === 'asm') st.draft.answers[q.id] = q.starter || '';
  S.changed();
  if (location.hash === '#examen-' + e.id) UI.route(); else location.hash = '#examen-' + e.id;
}

/* ---------- l'épreuve ---------- */
function sessionPage(main, e) {
  const st = est(e.id);
  const d = st.draft;
  const total = e.duration * 60000;
  const left = () => total - (Date.now() - d.start);
  if (d.timed && left() <= 0) { submit(e, true); return; }
  const save = () => S.soon();
  const timerEl = h('span.exam-timer');
  const doneEl = h('span.muted');
  const qs = allQ(e);
  const answered = () => qs.filter((q) => { const a = d.answers[q.id]; if (q.kind === 'calc') return (a || []).some((v) => !UI.calcEmpty(v)); return a && stripComments(a).trim() && stripComments(a).trim() !== stripComments(q.starter || '').trim(); }).length;
  const upd = () => {
    if (d.timed) {
      const l = left();
      timerEl.textContent = '⏱ ' + fmtTime(l);
      timerEl.classList.toggle('warn', l < 10 * 60000);
      timerEl.classList.toggle('crit', l < 60000);
      if (l <= 0) { leave(); submit(e, true); }
    } else timerEl.textContent = '⏱ ' + fmtTime(Date.now() - d.start) + ' (sans limite)';
    doneEl.textContent = `${answered()} / ${qs.length} questions commencées`;
  };
  const bar = h('div.exam-bar', h('strong', e.title), timerEl, doneEl, h('span.exam-sp'),
    h('button.btn', { onclick: () => { leave(); location.hash = '#examens'; } }, d.timed ? 'Quitter (le chrono continue)' : 'Pause'),
    h('button.btn.btn-primary', { onclick: () => UI.confirmBox(bar, 'Rendre ta copie ? Tu ne pourras plus la modifier.', () => submit(e, false)) }, UI.icon('check'), 'Rendre ma copie'));
  const page = h('div.page.exam-page');
  page.appendChild(bar);
  page.appendChild(h('div.callout.callout-examen', h('div.callout-t', 'Conditions d\'examen'),
    h('div.md', { html: UI.md(`Durée : **${fmtDur(total)}**${d.timed ? ' (la copie est ramassée automatiquement à la fin)' : ''}. Écris comme sur papier : pas de couleurs, pas de compilation, pas d'indices. Tes réponses sont enregistrées au fur et à mesure.\n\n${e.consignes || ''}`) })));
  if (UI.Memo) page.appendChild(h('p.muted', 'On ne sait pas si les prototypes seront donnés à l\'examen. Le prof a dit : pas de par cœur, il faut savoir manipuler. Essaie d\'abord sans ; si tu bloques : ', UI.Memo.chip()));
  if (!d.timed) page.querySelector('.callout').appendChild(h('p.muted', 'Mode entraînement : pas de limite de temps, mais essaie de rester dans les 1 h 30.'));
  for (const p of e.parts) {
    page.appendChild(h('h2.exam-part', p.title));
    if (p.intro) page.appendChild(h('div.md', { html: UI.md(p.intro) }));
    for (const q of p.questions) {
      const box = h('div.exam-q', { id: 'q-' + q.id });
      box.appendChild(h('div.exam-qh', h('span', `Exercice ${q.num}`), h('span.badge', `${fmtPts(q.pts)} pt${q.pts >= 2 ? 's' : ''}${q.bonus ? ' de bonus' : ''}`)));
      box.appendChild(h('div.md', { html: UI.md(q.q) }));
      if (q.kind === 'calc') {
        const a = d.answers[q.id] || (d.answers[q.id] = []);
        q.items.forEach((x, i) => box.appendChild(h('div.cx-item', q.items.length > 1 ? h('span.cx-num', String(i + 1)) : '', h('div.cx-body', h('div.md.cx-ask', { html: UI.md(x.ask) }), UI.calcField(x, { value: a[i], onInput: (v) => { a[i] = v; save(); upd(); } }).el))));
      } else if (q.kind === 'code' || q.kind === 'asm') {
        const ed = new UI.Editor({ value: d.answers[q.id] != null ? d.answers[q.id] : (q.starter || ''), paper: true, minLines: q.mode === 'program' || q.kind === 'asm' ? 10 : 8, mode: q.kind === 'asm' ? 'asm' : 'c', onChange: (v) => { d.answers[q.id] = v; save(); upd(); } });
        box.appendChild(h('div.exam-ans', ed.el));
      } else {
        const ta = h('textarea.exam-text', { rows: 4, spellcheck: 'true', placeholder: 'Ta réponse (une ou deux phrases)' });
        ta.value = d.answers[q.id] || '';
        ta.addEventListener('input', () => { d.answers[q.id] = ta.value; save(); upd(); });
        box.appendChild(ta);
      }
      page.appendChild(box);
    }
  }
  const endBox = h('div.exam-end');
  endBox.appendChild(h('button.btn.btn-primary', { onclick: () => UI.confirmBox(endBox, 'Rendre ta copie ? Tu ne pourras plus la modifier.', () => submit(e, false)) }, UI.icon('check'), 'Rendre ma copie'));
  page.appendChild(endBox);
  main.appendChild(page);
  upd();
  leave();
  ticker = setInterval(() => { if (!document.body.contains(timerEl)) { leave(); return; } upd(); }, 1000);
}

function submit(e, timeUp) {
  leave();
  const st = est(e.id);
  const d = st.draft;
  if (!d) return;
  const main = document.querySelector('.main');
  if (main) {
    UI.clear(main);
    main.appendChild(h('div.page', h('h1', 'Correction en cours…'), h('p.muted', timeUp ? 'Le temps est écoulé : ta copie a été ramassée. Le simulateur compile et teste tes réponses.' : 'Le simulateur compile et teste tes réponses.')));
  }
  setTimeout(() => {
    const results = gradeAll(e, d.answers);
    const auto = {};
    for (const [id, r] of Object.entries(results)) auto[id] = Math.round(r.frac * 1000) / 1000;
    const end = Math.min(Date.now(), d.timed ? d.start + e.duration * 60000 : Date.now());
    const att = { t: Date.now(), start: d.start, dur: end - d.start, timed: d.timed, timeUp: !!timeUp, answers: d.answers, auto, self: {}, fixes: {} };
    st.attempts.push(att);
    if (st.attempts.length > 8) st.attempts.splice(0, st.attempts.length - 8);
    delete st.draft;
    detailCache.set(att, results);
    // une question laissée vide ne dit rien de la maîtrise : seules les réponses comptent
    for (const q of allQ(e)) if (results[q.id] && !results[q.id].empty) S.record(`exam-${e.id}-${q.id}`, auto[q.id], q.skills || [], { kind: 'exam' });
    S.changed();
    if (location.hash === '#examen-' + e.id) UI.route(); else location.hash = '#examen-' + e.id;
  }, 30);
}

/* ---------- la correction ---------- */
function correctionPage(main, e, idx) {
  const st = est(e.id);
  const att = st.attempts[idx != null && st.attempts[idx] ? idx : st.attempts.length - 1];
  const page = h('div.page.exam-page');
  page.appendChild(h('div.crumb', h('a', { href: '#examens' }, 'Examens blancs'), ' / ', e.title));
  page.appendChild(h('h1', 'Correction : ' + e.title));
  let results = detailCache.get(att);
  if (!results) { results = gradeAll(e, att.answers); detailCache.set(att, results); }
  const head = h('div.card.exam-score');
  const table = h('div.exam-table');
  const renderHead = () => {
    UI.clear(head); UI.clear(table);
    const sc = score(e, att);
    head.appendChild(h('div.big', `${fmtPts(sc.total)} / 20`));
    head.appendChild(h('p.muted', `${new Date(att.t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} · ${att.timed ? 'chronométré' : 'sans chrono'} · temps passé : ${fmtDur(att.dur)}${att.timeUp ? ' (copie ramassée à la fin du temps)' : ''}${sc.bonus ? ` · dont ${fmtPts(sc.bonus)} de bonus` : ''}`));
    const pend = pendingSelf(e, att);
    if (pend.length) head.appendChild(h('div.fb-warn', `À faire : auto-évalue ${pend.length > 1 ? 'les questions' : 'la question'} ${pend.map((q) => q.num).join(', ')} (plus bas) : pour l'instant, elle${pend.length > 1 ? 's comptent' : ' compte'} 0.`));
    for (const q of allQ(e)) {
      const f = qFrac(att, q);
      table.appendChild(h('a.exam-trow', { href: '#q-' + q.id, onclick: (ev) => { ev.preventDefault(); const t = document.getElementById('q-' + q.id); if (t) { t.open = true; t.scrollIntoView({ behavior: 'smooth' }); } } },
        h('span.side-st.st-' + (f >= 0.999 ? 'done' : f > 0 ? 'partial' : 'tried')), h('span', `Exercice ${q.num}`), h('span.exam-pts', `${fmtPts(f * q.pts)} / ${fmtPts(q.pts)}`)));
    }
  };
  renderHead();
  page.appendChild(head);
  page.appendChild(table);
  page.appendChild(h('div.row', h('button.btn.btn-primary', { onclick: () => UI.confirmBox(page, 'Recommencer cet examen (chronométré) ?', () => start(e, true)) }, UI.icon('reset'), 'Refaire l\'examen'), h('a.btn', { href: '#examens' }, 'Tous les examens')));
  if (st.attempts.length > 1) {
    page.appendChild(h('p.muted', 'Tes tentatives : ', ...st.attempts.map((a, i) => h('a.exam-att' + (a === att ? '.on' : ''), { href: '#examen-' + e.id + '.' + i }, `${fmtPts(score(e, a).total)}/20`))));
  }
  for (const p of e.parts) {
    page.appendChild(h('h2.exam-part', p.title));
    for (const q of p.questions) page.appendChild(questionCorrection(e, q, att, results, renderHead));
  }
  main.appendChild(page);
}

function testRows(res) {
  const box = h('div.ws-tests');
  res.tests.forEach((x, i) => {
    if (x.noBuild) return;
    const row = h('details.test' + (x.ok ? '.ok' : '.ko'), !x.ok && !res.tests.slice(0, i).some((y) => !y.ok) ? { open: true } : null,
      h('summary', h('span.test-dot'), `Test ${i + 1}${x.t.name ? ' — ' + x.t.name : ''}`, x.ok ? '' : ' : échec'));
    if (x.t.stdin) row.appendChild(h('div.test-l', 'Entrée tapée : ', h('code', x.t.stdin.replace(/\n/g, '⏎ '))));
    if (x.t.note) row.appendChild(h('div.test-l', x.t.note));
    if (x.t.args && x.t.args.length) row.appendChild(h('div.test-l', 'Arguments : ', h('code', x.t.args.join(' '))));
    for (const m of x.issues || []) row.appendChild(h('div.fb-ko', m));
    if (x.t.code !== undefined) row.appendChild(h('div.test-l', `Code de retour attendu : ${x.t.code}, obtenu : ${x.exitCode == null ? '—' : x.exitCode}`));
    if (x.t.main) row.appendChild(h('details.test-main', h('summary', 'Le main de test'), UI.codeView(x.t.main)));
    row.appendChild(h('div.test-cols', h('div', h('div.test-l', 'Sortie obtenue'), h('pre.code.plain', ((x.got || '') + (x.crash ? '\n' + x.crash : '')) || '(rien)')),
      x.want !== undefined ? h('div', h('div.test-l', 'Sortie attendue' + (x.un ? ' (ordre des lignes libre)' : '')), h('pre.code.plain', x.want)) : x.t.want ? h('div', h('div.test-l', 'Attendu'), h('div.md', { html: UI.md(x.t.want) })) : ''));
    for (const q of x.peers || []) row.appendChild(h('div', h('div.test-l', 'Dans l\'autre terminal, ' + q.name + ' affiche'), h('pre.code.plain', q.text || '(rien)')));
    box.appendChild(row);
  });
  return box;
}

function autoReport(e, q, res) {
  const box = h('div');
  if (res.empty) { box.appendChild(h('div.fb-ko', 'Pas de réponse.')); return box; }
  if (res.asmErrors) { box.appendChild(h('div.fb-ko', 'Ton programme ne s\'assemble pas : la question vaut 0.')); box.appendChild(h('div.asm-errs', res.asmErrors.map((x) => h('div.term-err', { html: (x.line ? `ligne ${x.line} : ` : '') + UI.md(x.msg).replace(/^<p>|<\/p>\n?$/g, '') })))); return box; }
  if (res.missing) { box.appendChild(h('div.fb-ko.md', { html: UI.md(`Ta copie ne définit pas ${res.missing.map((n) => '`' + n + '`').join(' ni ')} : le nom de la fonction est imposé par l'énoncé.`) })); return box; }
  if (res.buildText) {
    box.appendChild(h('div.fb-ko', res.tests.every((x) => x.noBuild) ? 'Ta copie ne compile pas : la question vaut 0.' : 'Une partie des tests ne compile pas avec ta copie.'));
    if (res.errInTest) box.appendChild(h('p.muted', 'L\'erreur est dans le code de test ajouté à ta copie : vérifie le nom, les paramètres et le type de retour de tes fonctions (prototypes imposés).'));
    box.appendChild(h('pre.code.plain', res.buildText));
  }
  const n = res.tests.filter((x) => !x.noBuild).length;
  if (n) {
    const pass = res.tests.filter((x) => x.ok).length;
    box.appendChild(h('div.fb-' + (pass === res.tests.length ? 'ok' : 'ko'), `${pass} test${pass > 1 ? 's' : ''} sur ${res.tests.length} réussi${pass > 1 ? 's' : ''}.`));
    box.appendChild(testRows(res));
  }
  if (res.asm) {
    const pass = res.asm.filter((x) => x.ok).length;
    box.appendChild(h('div.fb-' + (pass === res.asm.length ? 'ok' : 'ko'), `${pass} test${pass > 1 ? 's' : ''} sur ${res.asm.length} réussi${pass > 1 ? 's' : ''}.`));
    box.appendChild(h('div.ws-tests', UI.asmTests(res.asm)));
  }
  if (res.crit.length) {
    const ul = h('ul.exam-crit');
    for (const x of res.crit) ul.appendChild(h('li' + (x.ok ? '.ok' : '.ko'), { html: (x.ok ? '✓ ' : '✗ ') + UI.md(x.c.label).replace(/^<p>|<\/p>$/g, '') }));
    box.appendChild(h('div.test-l', 'Points de la grille :'));
    box.appendChild(ul);
  }
  if (res.note) box.appendChild(h('div.fb-warn.md', { html: UI.md('**Accepté, mais…** ' + res.note) }));
  if (res.warns && res.warns.length) box.appendChild(h('details.solution', h('summary', `gcc -Wall : ${res.warns.length} avertissement${res.warns.length > 1 ? 's' : ''} dans ta copie`), h('pre.code.plain', res.warns.join('\n'))));
  return box;
}

function questionCorrection(e, q, att, results, refresh) {
  const f = qFrac(att, q);
  const det = h('details.exam-qc', { id: 'q-' + q.id, open: f < 0.999 ? true : null });
  const pts = h('span.badge');
  const setPts = () => { const g = qFrac(att, q); pts.textContent = `${fmtPts(g * q.pts)} / ${fmtPts(q.pts)}`; pts.className = 'badge ' + (g >= 0.999 ? 'b-ok' : g > 0 ? 'b-mid' : 'b-ko'); };
  setPts();
  det.appendChild(h('summary.exam-qh', h('span', `Exercice ${q.num}${q.bonus ? ' (bonus)' : ''}`), pts));
  det.appendChild(h('details.exam-stmt', h('summary', 'Énoncé'), h('div.md', { html: UI.md(q.q) })));
  const ans = att.answers[q.id] || '';
  if (q.kind === 'text') {
    det.appendChild(h('div.test-l', 'Ta réponse'));
    det.appendChild(h('div.exam-mytext', ans.trim() ? ans : '(pas de réponse)'));
    det.appendChild(h('div.test-l', 'Le corrigé'));
    det.appendChild(h('div.md.exam-answer', { html: UI.md(q.answer) }));
    det.appendChild(h('div.test-l', 'Auto-évaluation : coche ce que ta réponse contient vraiment'));
    const sel = (att.self || {})[q.id] || q.rubric.map(() => false);
    const boxes = q.rubric.map((r, i) => {
      const cb = h('input', { type: 'checkbox', checked: !!sel[i] });
      return { cb, el: h('label.exam-rub', cb, h('span', { html: UI.md(r).replace(/^<p>|<\/p>$/g, '') })) };
    });
    for (const b of boxes) det.appendChild(b.el);
    const msg = h('span.muted');
    det.appendChild(h('div.row', h('button.btn.btn-primary', { onclick: () => {
      att.self = att.self || {};
      att.self[q.id] = boxes.map((b) => b.cb.checked);
      const g = qFrac(att, q);
      S.record(`exam-${e.id}-${q.id}`, g, q.skills || [], { kind: 'exam' });
      setPts(); refresh();
      msg.textContent = 'Enregistré.';
    } }, (att.self || {})[q.id] ? 'Mettre à jour' : 'Valider mon auto-évaluation'), msg));
    return det;
  }
  const res = results[q.id] || { tests: [], crit: [] }, asm = q.kind === 'asm', lang = asm ? 'asm' : undefined;
  if (q.kind === 'calc') {
    for (const r of res.rows) det.appendChild(h('div.cx-item', h('div.cx-body', h('div.md.cx-ask', { html: UI.md(r.x.ask) }),
      h('div.' + (r.ok ? 'fb-ok' : 'fb-ko') + '.md', { html: UI.md(r.empty ? 'Pas de réponse.' : `${r.ok ? '✓' : '✗'} Ta réponse : ${r.x.kind === 'choice' || r.x.kind === 'text' ? UI.esc(UI.calcShow(r.v)) : '`' + UI.calcShow(r.v).replace(/`/g, '') + '`'}. ${r.ok ? r.note || '' : r.msg || ''}`) }),
      h('details.solution', r.ok ? null : { open: true }, h('summary', 'La correction, étape par étape'), UI.calcSteps(r.x)))));
    return det;
  }
  det.appendChild(h('div.test-l', 'Ta copie'));
  det.appendChild(ans.trim() ? UI.codeView(ans, { lang }) : h('p.muted', '(vide)'));
  det.appendChild(autoReport(e, q, res));
  // corriger une faute de frappe (si la copie ne compilait pas)
  if (!res.empty && (res.missing || res.asmErrors || (res.buildText && res.tests.every((x) => x.noBuild)))) {
    const fx = (att.fixes || {})[q.id];
    const fbox = h('details.solution', h('summary', fx ? `Faute corrigée : ${fmtPts(fx.frac * q.pts)} point(s) récupéré(s)` : 'Ce n\'était qu\'une faute de frappe ? Corrige-la (75 % des points)'));
    fbox.appendChild(h('p.muted', `Sur une vraie copie, le correcteur aurait peut-être lu ce que tu voulais écrire. Corrige ici une petite faute (au plus ${FIX_MAX} caractères changés) : les tests sont relancés et tu récupères 75 % des points obtenus.`));
    const ed = new UI.Editor({ value: fx ? fx.answer : ans, minLines: 6, mode: lang || 'c' });
    const out = h('div');
    fbox.appendChild(ed.el);
    fbox.appendChild(h('div.row', h('button.btn.btn-primary', { onclick: () => {
      UI.clear(out);
      const nv = ed.value;
      const dist = editDistance(ans, nv, FIX_MAX);
      if (dist > FIX_MAX) { out.appendChild(h('div.fb-ko', `Trop de changements (plus de ${FIX_MAX} caractères) : ce n'est plus une faute de frappe. Pour t'entraîner, ouvre-la dans le bac à sable.`)); return; }
      const ctx = { results, answers: att.answers };
      const r2 = gradeQ(e, q, nv, ctx);
      out.appendChild(autoReport(e, q, r2));
      const fr = Math.round(r2.frac * FIX_FACTOR * 1000) / 1000;
      if (fr > ((att.fixes || {})[q.id] || { frac: 0 }).frac) { att.fixes = att.fixes || {}; att.fixes[q.id] = { answer: nv, frac: fr }; S.changed(); }
      out.appendChild(h('div.fb-' + (fr > 0 ? 'ok' : 'ko'), `Après correction : ${fmtPts(fr * q.pts)} / ${fmtPts(q.pts)} (75 % de ${fmtPts(r2.frac * q.pts)}).`));
      setPts(); refresh();
    } }, 'Relancer la correction')));
    fbox.appendChild(out);
    det.appendChild(fbox);
  }
  det.appendChild(h('details.solution', h('summary', 'Le corrigé'), UI.codeView(q.solution, { lang }), q.solExpl ? h('div.md', { html: UI.md(q.solExpl) }) : ''));
  if (!res.empty && asm) det.appendChild(h('div.row', h('button.btn', { onclick: () => UI.openSandbox((att.fixes || {})[q.id] ? att.fixes[q.id].answer : ans, 'asm') }, UI.icon('code'), 'Ouvrir ma réponse dans le bac à sable')));
  else if (!res.empty) {
    const t0 = q.tests.find((t) => t.main) || q.tests[0];
    det.appendChild(h('div.row', h('button.btn', { onclick: () => UI.openSandbox(wholeProgram(e, q, (att.fixes || {})[q.id] ? att.fixes[q.id].answer : ans, t0, { results, answers: att.answers })) }, UI.icon('code'), 'Ouvrir ma réponse dans le bac à sable')));
  }
  return det;
}

/* ---------- page « examen » : épreuve en cours, correction, ou présentation ---------- */
function examPage(main, arg) {
  const [id, n] = String(arg || '').split('.');
  const e = examById(id);
  if (!e) { listPage(main); return; }
  const st = est(e.id);
  if (n !== undefined && st.attempts[+n]) { correctionPage(main, e, +n); return; }
  if (st.draft) { sessionPage(main, e); return; }
  if (st.attempts.length) { correctionPage(main, e); return; }
  const page = h('div.page');
  page.appendChild(h('div.crumb', h('a', { href: '#examens' }, 'Examens blancs'), ' / ', e.title));
  page.appendChild(h('h1', e.title));
  page.appendChild(h('p.lead', e.summary));
  page.appendChild(h('div.row', h('button.btn.btn-primary', { onclick: () => start(e, true) }, UI.icon('exam'), 'Commencer (chronométré)'), h('button.btn', { onclick: () => start(e, false) }, 'S\'entraîner sans chrono')));
  main.appendChild(page);
}

/* ---------- test de saut d'un chapitre ---------- */
function skipItems(ch) {
  const quick = ch.items.filter((x) => ['qcm', 'predict', 'calc'].includes(x.type));
  const code = ch.items.filter((x) => ['code', 'bug', 'asm'].includes(x.type));
  const pick = (arr, k) => { if (arr.length <= k) return arr.slice(); const out = []; for (let i = 0; i < k; i++) out.push(arr[Math.floor((i + 0.5) * arr.length / k)]); return out; };
  const items = pick(quick, 4).concat(code.length ? (code.length > 2 ? [code[Math.floor(code.length / 2)], code[code.length - 1]] : code) : []);
  return items.slice(0, 6);
}
UI.skipItems = skipItems;

function skipPage(main, chId) {
  const C = UI.Content;
  const ch = C.ch(chId);
  const page = h('div.page.page-wide');
  if (!ch || !ch.items.length) { page.appendChild(h('h1', 'Chapitre introuvable')); main.appendChild(page); return; }
  const items = skipItems(ch);
  page.appendChild(h('div.crumb', h('a', { href: '#c-' + ch.id }, `${UI.chName(ch)} — ${ch.title}`), ' / test de saut'));
  page.appendChild(h('h1', `Test de saut : ${UI.chName(ch)}`));
  const holder = h('div');
  page.appendChild(holder);
  main.appendChild(page);
  if (!items.length) { holder.appendChild(h('p', 'Ce chapitre n\'a pas d\'exercice adapté à un test rapide : ouvre les chapitres dans les réglages si tu le connais déjà.')); return; }
  const scores = [];
  const intro = () => {
    UI.clear(holder);
    holder.appendChild(h('p.lead', `Tu connais déjà ce chapitre ? ${items.length} exercices tirés du chapitre, sans indice. Avec au moins 80 % de réussite, le chapitre est validé et le suivant s'ouvre. Les exercices réussis comptent aussi dans ta maîtrise.`));
    holder.appendChild(h('div.row', h('button.btn.btn-primary', { onclick: () => step(0) }, UI.icon('play'), 'Commencer le test'), h('a.btn', { href: '#c-' + ch.id }, 'Retour au chapitre')));
  };
  const step = (k) => {
    UI.clear(holder);
    const m = document.querySelector('.main');
    if (m) m.scrollTop = 0;
    if (k >= items.length) return finish();
    const ex = items[k];
    const before = (S.state.ex[ex.id] || {}).tries || 0;
    const take = () => { const e = S.state.ex[ex.id]; return e && e.tries > before ? e.last || 0 : 0; };
    holder.appendChild(h('div.skip-head', h('span', `Question ${k + 1} sur ${items.length}`), h('strong', ex.title), h('span.exam-sp'),
      h('button.btn', { onclick: () => { scores[k] = take(); step(k + 1); } }, 'Je ne sais pas, question suivante')));
    const fn = UI.Ex[ex.type === 'bug' ? 'code' : ex.type];
    holder.appendChild(fn(ex, (ok, again) => { if (again) { step(k); return; } scores[k] = take(); step(k + 1); }, { noHints: true }));
  };
  const finish = () => {
    const avg = scores.reduce((s, x) => s + (x || 0), 0) / items.length;
    const passed = avg >= 0.8;
    if (passed) { S.state.chapters[ch.id] = Object.assign({}, S.state.chapters[ch.id], { skipped: true, t: Date.now() }); S.changed(); }
    const next = C.of(ch.part)[ch.num];
    holder.appendChild(h('div.card',
      h('div.big', UI.pct(avg)),
      passed ? h('div.fb-ok', `${UI.chName(ch)} validé${next ? ' : le chapitre suivant est ouvert' : ''}.`) : h('div.fb-ko', 'Pas tout à fait (il faut 80 %). Le parcours du chapitre te fera revoir ce qui manque, sans perdre de temps sur ce que tu sais déjà.'),
      h('ul.plain', items.map((x, i) => h('li', `${UI.pct(scores[i] || 0)} — ${x.title}`))),
      h('div.row', passed && next ? h('a.btn.btn-primary', { href: '#c-' + next.id }, UI.chName(next), UI.icon('next')) : h('a.btn.btn-primary', { href: '#c-' + ch.id }, 'Retour au chapitre'),
        h('button.btn', { onclick: () => { scores.length = 0; intro(); } }, UI.icon('reset'), 'Refaire le test'))));
  };
  intro();
}

UI.Exam = { listPage, examPage, skipPage, leave, gradeAll, gradeCode, score, allQ, editDistance };

})(typeof globalThis !== 'undefined' ? globalThis : this);
