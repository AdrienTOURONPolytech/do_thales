/* Révisions C : examens blancs chronométrés, « sur papier » (pas de compilation pendant l'épreuve),
   corrigés ensuite automatiquement : programmes compilés et testés par le simulateur, QCM, barème sur 20. */
(function (G) {
'use strict';
const UI = G.UI, CC = G.CC;
const h = UI.h;
const S = () => UI.Store;

const exams = () => G.CONTENT_EXAMS || [];
const findItem = (id) => { for (const c of G.CONTENT_CHAPTERS || []) for (const x of c.items) if (x.id === id) return x; return null; };

/* une question d'examen, complétée par l'exercice des chapitres auquel elle renvoie */
function question(q) {
  const base = q.ref ? findItem(q.ref) : null;
  const x = Object.assign({}, base || {}, q);
  if (base && base.type === 'bug') x.type = 'code';
  if (!x.type && base) x.type = base.type;
  x.title = q.title || (base && base.title) || '';
  if (q.pre) { const pre = findItem(q.pre); if (pre) x.preBody = pre.body; }
  return x;
}
const allQuestions = (exam) => [].concat(...exam.parts.map((p) => p.questions.map(question)));

function examState(id) {
  const st = S().state;
  st.exams = st.exams || {};
  return st.exams[id] || null;
}
function saveState(id, v) {
  const st = S().state;
  st.exams = st.exams || {};
  st.exams[id] = v;
  S().changed();
}

/* ---------- correction ---------- */
function gradeCode(q, code) {
  const file = q.file || 'main.c';
  let b;
  try { b = CC.build([{ name: file, src: code }], { Wall: true, Wextra: true, lm: true }); } catch (e) { return { frac: 0, compile: 'Erreur interne du simulateur : ' + (e.message || e), tests: [], must: [] }; }
  if (!b.ok) return { frac: 0, compile: b.text, tests: [], must: [], compileFailed: true };
  const tests = [];
  let pass = 0;
  for (const t of q.tests || []) {
    let r;
    try {
      r = CC.run(b.prog, { stdin: t.stdin || '', stdinClosed: true, args: t.args || [], seed: 11, echoInput: false, tty: false, maxSteps: 3e6, files: t.files ? Object.entries(t.files).map(([name, data]) => ({ name, data })) : [] });
    } catch (e) { tests.push({ t, ok: false, got: 'Erreur interne du simulateur.' }); continue; }
    let ok = t.out !== undefined ? UI.normOut(r.stdout) === UI.normOut(t.out) : t.outRe ? new RegExp(t.outRe).test(r.stdout) : true;
    if (t.code !== undefined && r.exitCode !== t.code) ok = false;
    if (r.signal || r.timeout) ok = false;
    const extra = [];
    for (const [n, want] of Object.entries(t.outFiles || {})) {
      const f = r.files && r.files.get(n);
      if (!f || UI.normOut(CC.decodeUtf8(f.data)) !== UI.normOut(want)) { ok = false; extra.push(`Fichier ${n} incorrect ou absent.`); }
    }
    if (q.memcheck) { const m = UI.memProblems(r); if (m.length) { ok = false; extra.push(...m); } }
    if (ok) pass++;
    tests.push({ t, ok, got: r.stdout + (r.shell ? (r.stdout && !r.stdout.endsWith('\n') ? '\n' : '') + r.shell : '') + (r.timeout ? '\n[arrêté : trop long, boucle infinie ?]' : ''), extra });
  }
  const must = (q.must || []).filter((m) => !new RegExp(m[0], 'm').test(code)).map((m) => m[1]);
  const total = (q.tests || []).length;
  const frac = (total ? pass / total : 1) * (must.length ? 0.5 : 1);
  return { frac, compile: b.text, tests, must, pass, total };
}
function gradeQcm(q, picks) {
  const set = new Set(picks || []);
  const nOk = q.choices.filter((c) => c.ok).length;
  let good = 0, bad = 0;
  q.choices.forEach((c, i) => { if (set.has(i)) { if (c.ok) good++; else bad++; } });
  return { frac: Math.max(0, (good - bad) / nOk), picks: [...set] };
}
function grade(exam, answers) {
  const items = [];
  let earned = 0, max = 0, bonus = 0;
  for (const q of allQuestions(exam)) {
    const a = answers[q.id];
    let res;
    if (q.type === 'qcm') res = gradeQcm(q, a);
    else res = gradeCode(q, a != null ? a : (q.starter || ''));
    const pts = Math.round(res.frac * q.pts * 4) / 4;
    items.push({ id: q.id, pts, max: q.pts, bonus: !!q.bonus, res });
    if (q.bonus) bonus += pts; else { earned += pts; max += q.pts; }
  }
  const score = Math.min(20, ((earned + bonus) / (max || 1)) * 20);
  return { score: Math.round(score * 4) / 4, earned, bonus, max, items, date: Date.now() };
}

UI.examGrade = (exam, answers) => grade(exam, answers);
UI.examQuestions = (exam) => allQuestions(exam);

/* ---------- pages ---------- */
const fmtTime = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const fmtNote = (x) => String(x).replace('.', ',');

UI.examsPage = function (main, examId) {
  const exam = examId && exams().find((e) => e.id === examId);
  if (exam) {
    const st = examState(exam.id);
    if (st && st.done) return correctionPage(main, exam, st);
    if (st && st.started) return runPage(main, exam, st);
    return introPage(main, exam);
  }
  const page = h('div.page');
  page.appendChild(h('h1', 'Examens blancs'));
  page.appendChild(h('p.lead', 'Les deux annales du dépôt, dans les conditions de l\'examen : 1 h 30 chronométrée, sur « papier » (pas de compilation, pas de tests, pas de coloration). À la fin, ta copie est corrigée automatiquement : chaque programme est compilé et testé par le simulateur, et tu obtiens une note sur 20 avec le détail.'));
  for (const e of exams()) {
    const st = examState(e.id);
    const hist = (st && st.history) || [];
    const best = hist.length ? Math.max(...hist.map((x) => x.score)) : null;
    const status = st && st.started && !st.done ? 'En cours' : st && st.done ? `Dernière note : ${fmtNote(st.result.score)}/20` : 'Pas encore fait';
    page.appendChild(h('div.card.exam-card',
      h('div.card-t', e.title),
      h('p.muted', `Annale ${e.source} · ${e.duration} min · ${allQuestions(e).length} questions · ${status}${best !== null && hist.length > 1 ? ` · meilleure note : ${fmtNote(best)}/20` : ''}`),
      h('a.btn.btn-primary', { href: '#examen-' + e.id }, UI.icon(st && st.started && !st.done ? 'play' : st && st.done ? 'check' : 'play'), st && st.started && !st.done ? 'Reprendre' : st && st.done ? 'Voir la correction' : 'Commencer')));
  }
  page.appendChild(h('p.muted', 'Conseil : fais d\'abord les chapitres correspondants (sujet 1 : chapitres 1 à 8 ; sujet 2 : chapitres 10 et 11). Le barème est indicatif : les sujets n\'en donnent pas.'));
  main.appendChild(page);
};

function introPage(main, exam) {
  const page = h('div.page');
  page.appendChild(h('div.crumb', h('a', { href: '#examens' }, 'Examens blancs'), ' / ', exam.source));
  page.appendChild(h('h1', exam.title));
  page.appendChild(h('div.md', { html: UI.md(exam.intro) }));
  page.appendChild(h('ul', exam.parts.map((p) => h('li', `${p.title} : ${p.questions.map((q) => q.label).join(', ')}`))));
  page.appendChild(h('div.md', { html: UI.md('> [!attention]\n> Le chronomètre démarre dès que tu cliques, et continue même si tu fermes la page. À la fin du temps, la copie est rendue automatiquement. Tes réponses sont enregistrées au fur et à mesure.') }));
  page.appendChild(h('button.btn.btn-primary', { onclick: () => { saveState(exam.id, { started: Date.now(), answers: {}, done: false, history: ((examState(exam.id) || {}).history) || [] }); location.hash = '#examen-' + exam.id; UI.examsPage(UI.clear(main), exam.id); } }, UI.icon('play'), `Commencer l'épreuve (${exam.duration} min)`));
  main.appendChild(page);
}

function runPage(main, exam, st) {
  const page = h('div.page.page-wide.exam-run');
  const end = st.started + exam.duration * 60000;
  const timer = h('span.exam-timer');
  const submit = () => {
    const cur = examState(exam.id);
    if (!cur || cur.done) return;
    const result = grade(exam, cur.answers || {});
    cur.done = true;
    cur.result = result;
    cur.history = (cur.history || []).concat([{ date: result.date, score: result.score }]);
    saveState(exam.id, cur);
    UI.clear(main);
    correctionPage(main, exam, cur);
    window.scrollTo(0, 0);
  };
  const confirmEl = h('div');
  const bar = h('div.exam-bar', h('strong', exam.source), timer,
    h('button.btn.btn-primary', { onclick: () => { UI.clear(confirmEl); confirmEl.appendChild(h('div.confirm', h('span', 'Rendre la copie maintenant ? Tu ne pourras plus la modifier.'), h('button.btn.btn-primary', { onclick: submit }, 'Rendre'), h('button.btn', { onclick: () => UI.clear(confirmEl) }, 'Continuer'))); } }, UI.icon('check'), 'Rendre la copie'));
  page.appendChild(bar);
  page.appendChild(confirmEl);
  const tick = () => {
    if (!document.body.contains(timer)) return;
    const left = end - Date.now();
    timer.textContent = 'Temps restant : ' + fmtTime(left);
    timer.classList.toggle('exam-late', left < 10 * 60000);
    if (left <= 0) { submit(); return; }
    setTimeout(tick, 1000);
  };
  page.appendChild(h('h1', exam.title));
  page.appendChild(h('div.md', { html: UI.md(exam.intro) }));
  const save = (qid, v) => { const cur = examState(exam.id); cur.answers = cur.answers || {}; cur.answers[qid] = v; saveState(exam.id, cur); };
  for (const part of exam.parts) {
    page.appendChild(h('h2', part.title));
    if (part.intro) page.appendChild(h('div.md', { html: UI.md(part.intro) }));
    for (const q0 of part.questions) {
      const q = question(q0);
      const card = h('div.card.exam-q');
      card.appendChild(h('div.exam-q-head', h('strong', q.label), h('span', q.title ? ' — ' + q.title : ''), h('span.badge', `${fmtNote(q.pts)} pt${q.pts > 1 ? 's' : ''}${q.bonus ? ' (bonus)' : ''}`)));
      if (q.preBody) card.appendChild(h('details.exam-pre', h('summary', 'Rappel du sujet (données, affichage attendu)'), h('div.md', { html: UI.md(q.preBody) })));
      card.appendChild(h('div.md', { html: UI.md(q.q || '') }));
      const a = (st.answers || {})[q.id];
      if (q.type === 'qcm') {
        const picks = new Set(a || []);
        card.appendChild(h('p.muted', 'Coche toutes les réponses justes.'));
        const list = h('div.qcm-choices');
        q.choices.forEach((c, i) => {
          const b = h('button.qcm-choice' + (picks.has(i) ? '.on' : ''), { onclick: () => { if (picks.has(i)) picks.delete(i); else picks.add(i); b.classList.toggle('on'); save(q.id, [...picks]); } }, h('span', { html: UI.md(c.t).replace(/^<p>|<\/p>$/g, '') }));
          list.appendChild(b);
        });
        card.appendChild(list);
      } else {
        if (q.example) card.appendChild(h('div.md', { html: UI.md('**Exemple d\'exécution :**\n```term\n' + q.example + '\n```') }));
        const ed = new UI.Editor({ value: a != null ? a : (q.starter || ''), paper: true, minLines: 12, onChange: (v) => save(q.id, v) });
        card.appendChild(h('div.exam-file', q.file || 'main.c'));
        card.appendChild(ed.el);
      }
      page.appendChild(card);
    }
  }
  page.appendChild(h('div.ex-foot', h('button.btn.btn-primary', { onclick: () => { window.scrollTo(0, 0); bar.querySelector('.btn').click(); } }, UI.icon('check'), 'Rendre la copie')));
  main.appendChild(page);
  tick();
}

function correctionPage(main, exam, st) {
  const r = st.result;
  const page = h('div.page.page-wide');
  page.appendChild(h('div.crumb', h('a', { href: '#examens' }, 'Examens blancs'), ' / ', exam.source));
  page.appendChild(h('h1', 'Correction — ' + exam.title));
  const mins = Math.round((r.date - st.started) / 60000);
  page.appendChild(h('div.card.exam-score', h('div.big', `${fmtNote(r.score)} / 20`),
    h('p.muted', `${fmtNote(r.earned)} pts sur ${fmtNote(r.max)}${r.bonus ? ` + ${fmtNote(r.bonus)} pt${r.bonus > 1 ? 's' : ''} de bonus` : ''} · copie rendue en ${mins} min`),
    h('div', h('button.btn', { onclick: () => { saveState(exam.id, { history: st.history || [] }); UI.examsPage(UI.clear(main), exam.id); } }, UI.icon('reset'), 'Repasser ce sujet'), ' ', h('a.btn', { href: '#examens' }, 'Tous les sujets'))));
  const byId = {};
  for (const it of r.items) byId[it.id] = it;
  for (const part of exam.parts) {
    page.appendChild(h('h2', part.title));
    for (const q0 of part.questions) {
      const q = question(q0);
      const it = byId[q.id];
      if (!it) continue;
      const full = it.pts >= it.max, zero = it.pts === 0;
      const card = h('details.card.exam-q.exam-corr' + (full ? '.ok' : zero ? '.ko' : '.mid'), full ? null : { open: true });
      card.appendChild(h('summary.exam-q-head', h('strong', q.label), h('span', q.title ? ' — ' + q.title : ''), h('span.badge', `${fmtNote(it.pts)} / ${fmtNote(it.max)}${it.bonus ? ' (bonus)' : ''}`)));
      const res = it.res;
      if (q.type === 'qcm') {
        const picks = new Set(res.picks || []);
        const list = h('div.qcm-choices');
        q.choices.forEach((c, i) => {
          const b = h('div.qcm-choice' + (c.ok ? '.good' : picks.has(i) ? '.bad' : '') + (picks.has(i) ? '.on' : ''), h('span', { html: (picks.has(i) ? '☑ ' : '☐ ') + UI.md(c.t).replace(/^<p>|<\/p>$/g, '') }));
          if (c.why && (picks.has(i) || c.ok)) b.appendChild(h('div.qcm-why', { html: UI.md(c.why) }));
          list.appendChild(b);
        });
        card.appendChild(list);
      } else {
        const code = (st.answers || {})[q.id];
        card.appendChild(h('div.test-l', 'Ta copie :'));
        card.appendChild(UI.codeView(code != null ? code : (q.starter || '')));
        if (res.compileFailed) card.appendChild(h('div.fb-ko', 'Le programme ne compile pas : 0 point. Message de gcc :'));
        if (res.compile) card.appendChild(h('pre.code.plain', res.compile));
        if (!res.compileFailed) card.appendChild(h('div.' + (res.pass === res.total ? 'fb-ok' : 'fb-ko'), `${res.pass} test${res.pass > 1 ? 's' : ''} sur ${res.total} réussi${res.pass > 1 ? 's' : ''}.`));
        for (const m of res.must || []) card.appendChild(h('div.fb-warn', m + ' (note divisée par 2)'));
        for (const x of res.tests || []) {
          const row = h('details.test' + (x.ok ? '.ok' : '.ko'), h('summary', h('span.test-dot'), x.t.name || 'test', x.ok ? '' : ' : échec'));
          if (x.t.stdin) row.appendChild(h('div.test-l', 'Entrée : ', h('code', x.t.stdin.replace(/\n/g, '⏎ '))));
          if (x.t.args && x.t.args.length) row.appendChild(h('div.test-l', 'Arguments : ', h('code', x.t.args.join(' '))));
          row.appendChild(h('div.test-cols', h('div', h('div.test-l', 'Sortie obtenue'), h('pre.code.plain', x.got || '')), x.t.out !== undefined ? h('div', h('div.test-l', 'Sortie attendue'), h('pre.code.plain', x.t.out)) : ''));
          if (x.extra && x.extra.length) row.appendChild(h('div.test-mem', h('pre.code.plain', x.extra.join('\n'))));
          card.appendChild(row);
        }
        if (q.solution) card.appendChild(h('details.solution', h('summary', 'Une solution'), UI.codeView(q.solution), q.solExpl ? h('div.md', { html: UI.md(q.solExpl) }) : ''));
      }
      if (q.ref) card.appendChild(h('p.muted', 'Pour t\'entraîner encore : ', h('a', { href: '#e-' + q.ref }, 'l\'exercice correspondant du parcours'), '.'));
      page.appendChild(card);
    }
  }
  main.appendChild(page);
}

})(typeof globalThis !== 'undefined' ? globalThis : this);
