/* Révisions C : l'application (navigation, vues, barre de progression). */
(function (G) {
'use strict';
const UI = G.UI;
const h = UI.h;
const S = UI.Store;

/* ---------- contenu ---------- */
const Content = UI.Content = {
  chapters: G.CONTENT_CHAPTERS || [],
  skills: G.CONTENT_SKILLS || [],
  fiches: G.CONTENT_FICHES || {},
  ch(id) { return this.chapters.find((c) => c.id === id); },
  item(chId, id) { const c = this.ch(chId); return c ? c.items.find((x) => x.id === id) : null; },
  all() { const out = []; for (const c of this.chapters) for (const x of c.items) out.push(Object.assign({ ch: c }, x)); return out; },
  exercisesForSkill(sk) { return this.all().filter((x) => x.type !== 'lesson' && (x.skills || []).includes(sk)); },
  skill(id) { return this.skills.find((s) => s.id === id); }
};

/* un chapitre est ouvert si le précédent est assez avancé (ou passé avec le test de saut) */
function unlocked(ch) {
  const i = Content.chapters.indexOf(ch);
  if (i <= 0) return true;
  const prev = Content.chapters[i - 1];
  if (!prev.items.length) return unlocked(prev);
  if (S.state.chapters[prev.id] && S.state.chapters[prev.id].skipped) return true;
  if (S.state.chapters[ch.id] && S.state.chapters[ch.id].skipped) return true;
  return S.chapterProgress(prev) >= 0.6 || S.state.settings.allOpen;
}
UI.unlocked = unlocked;

/* mode papier progressif : les exercices de programmation passent « sur papier » à partir du chapitre 9,
   et pour les notions déjà maîtrisées à 50 % ; réglable (toujours / jamais), et par exercice */
function paperFor(ex, ch) {
  if (!['code', 'bug'].includes(ex.type)) return false;
  const mode = S.state.settings.paper || 'auto';
  if (mode === 'never') return false;
  const e = S.state.ex[ex.id];
  if (e && e.paperOff) return false;
  if (mode === 'always' || ex.paper) return true;
  if (ch && ch.num >= 9) return true;
  const sk = ex.skills || [];
  return sk.length > 0 && sk.every((id) => { const m = S.skill(id); return (m.real || m).mastery >= 0.5; });
}
UI.paperFor = paperFor;

/* ---------- structure de la page ---------- */
const VIEWS = [
  ['parcours', 'Parcours', 'map'],
  ['fiches', 'Fiches', 'book'],
  ['revisions', 'Révisions', 'review'],
  ['bac-a-sable', 'Bac à sable', 'code'],
  ['examens', 'Examens', 'exam'],
  ['oral', 'Oral', 'mic'],
  ['progression', 'Progression', 'chart']
];
let els = {};

function layout() {
  const act = h('nav.activity', { 'aria-label': 'Sections' });
  for (const [id, label, icon] of VIEWS) act.appendChild(h('a.act', { href: '#' + id, title: label, 'data-view': id }, UI.icon(icon), h('span.act-l', label)));
  act.appendChild(h('div.act-sp'));
  act.appendChild(h('a.act', { href: '#reglages', title: 'Réglages', 'data-view': 'reglages' }, UI.icon('gear'), h('span.act-l', 'Réglages')));
  const side = h('aside.side');
  const main = h('main.main', { tabindex: '-1' });
  const status = h('footer.status');
  const app = h('div.app', act, side, main, status);
  document.body.appendChild(app);
  els = { act, side, main, status, app };
  renderStatus();
  if (UI.Ascii) UI.Ascii.mount();
}

function renderStatus() {
  const g = S.global();
  const st = els.status;
  UI.clear(st);
  const pot = S.potential();
  const bar = UI.masteryBar(g, pot, '', 1);
  st.appendChild(h('a.st-item.st-mastery', { href: '#progression', title: `Ta maîtrise du C, sur tout le programme de l'examen : ${UI.pct1(g)}.` + (pot > g + 0.0005 ? ` La partie hachurée de la barre, c'est ce que tu regagnerais en revoyant tes notions (${UI.pct1(pot)}).` : '') + ' Clique pour le détail.' }, h('span', 'Maîtrise du C'), bar, h('strong', UI.pct(g))));
  const se = S.seance();
  if (se && r1(se.left) - r1(se.arrived) >= 0.0009) {
    st.appendChild(h('a.st-item', { href: '#progression', title: `Ta dernière séance s'est terminée ${UI.when(se.from)} à ${UI.pct1(se.left)}. Pendant ton absence, l'oubli a fait baisser ta maîtrise à ${UI.pct1(se.arrived)}. Clique pour comprendre pourquoi.` },
      UI.icon('fade'), `${UI.pts(r1(se.arrived) - r1(se.left)).replace(' points', ' pts').replace(' point', ' pt')} d'oubli ${sinceShort(se.from)}`));
  }
  const due = Content.skills.filter((s) => S.skill(s.id).due).length;
  if (due) st.appendChild(h('a.st-item', { href: '#revisions' }, UI.icon('review'), `${due} notion${due > 1 ? 's' : ''} à réviser`));
  st.appendChild(h('div.st-sp'));
  if (S.state.examDate) {
    const d = Math.ceil((new Date(S.state.examDate + 'T08:00:00') - Date.now()) / 86400000);
    if (d >= 0) st.appendChild(h('a.st-item', { href: '#reglages' }, UI.icon('exam'), d === 0 ? 'Examen aujourd\'hui' : `Examen dans ${d} jour${d > 1 ? 's' : ''}`));
  } else st.appendChild(h('a.st-item.st-dim', { href: '#reglages' }, UI.icon('exam'), 'Date d\'examen ?'));
  const sync = { local: 'Sauvegardé dans ce navigateur', sync: 'Synchronisation…', ok: 'Sauvegardé en ligne', err: 'Échec de la sauvegarde en ligne' }[S.syncStatus] || '';
  st.appendChild(h('span.st-item.st-dim', sync));
}

/* valeur arrondie au dixième de point, comme elle est affichée : les écarts affichés tombent juste (38,2 − 35,8 = 2,4) */
const r1 = (x) => Math.round(x * 1000) / 1000;

/* « depuis hier », « depuis 9 h 05 », « en 4 jours » */
function sinceShort(t) {
  const d = new Date(t), now = new Date();
  const day0 = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const n = Math.round((day0(now) - day0(d)) / 86400000);
  if (n <= 0) return `depuis ${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`;
  if (n === 1) return 'depuis hier';
  if (n === 2) return 'depuis avant-hier';
  return `en ${n} jours`;
}

/* l'oubli expliqué avec tes chiffres : ta dernière séance, ce que tu regagnerais en révisant (full : la version de la page Progression) */
function forgetting(full) {
  const g = S.global(), pot = S.potential();
  const out = [];
  const se = S.seance();
  if (se && r1(se.left) - r1(se.arrived) >= 0.0009) {
    const p = h('p', `Ta dernière séance s'est terminée ${UI.when(se.from)} à ${UI.pct1(se.left)}. Pendant ton absence, l'oubli t'a fait perdre `, h('strong', UI.pts(r1(se.arrived) - r1(se.left)).slice(1)), ` : ${UI.pct1(se.arrived)} à ton arrivée.`);
    if (Math.abs(r1(se.now) - r1(se.arrived)) >= 0.0009) p.appendChild(document.createTextNode(` Depuis, avec tes exercices : ${UI.pts(r1(se.now) - r1(se.arrived))} (${UI.pct1(se.now)} maintenant).`));
    out.push(p);
  }
  if (r1(pot) - r1(g) >= 0.0009) {
    const due = Content.skills.filter((sk) => S.skill(sk.id).due).length;
    out.push(h('p', `Si tu revoyais aujourd'hui toutes les notions travaillées, tu remonterais à `, h('strong', UI.pct1(pot)), ` (${UI.pts(r1(pot) - r1(g))}).`,
      due ? [' Les plus effacées t\'attendent dans ', h('a', { href: '#revisions' }, `Révisions (${due} notion${due > 1 ? 's' : ''})`), '.'] : ''));
  }
  if (full && S.lastActivity()) {
    const now = Date.now();
    out.push(h('p', 'Sans réviser : ' + [3, 7, 14].map((n) => `${UI.pct1(S.global(now + n * 86400000))} dans ${n} jours`).join(', ') + '.'));
  }
  return out;
}

/* ---------- panneau latéral : plan du parcours ---------- */
let sideCur = null, sideTimer = null;
function renderSide(cur) {
  sideCur = cur;
  const keep = els.side ? els.side.scrollTop : 0;
  renderSideInner(cur);
  if (els.side) els.side.scrollTop = keep;
}
function renderSideInner(cur) {
  const side = els.side;
  UI.clear(side);
  side.appendChild(h('div.side-t', 'Parcours'));
  for (const ch of Content.chapters) {
    const open = unlocked(ch);
    const p = S.chapterProgress(ch);
    const active = cur && cur.ch === ch.id;
    const head = h('a.side-ch' + (active ? '.on' : '') + (open ? '' : '.locked'), { href: '#c-' + ch.id },
      h('span.side-num', String(ch.num)), h('span.side-name', ch.title), open ? h('span.side-p', ch.items.length ? Math.round(p * 100) + '%' : '') : UI.icon('lock'));
    side.appendChild(head);
    if (active && ch.items.length) {
      const list = h('div.side-items');
      for (const x of ch.items) {
        const s = S.exStatus(x.id);
        list.appendChild(h('a.side-it' + (cur.ex === x.id ? '.on' : ''), { href: '#e-' + x.id },
          h('span.side-st.st-' + (s || 'none')), h('span', x.title), h('span.side-type', TYPE_LABEL[x.type] || '')));
      }
      side.appendChild(list);
    }
  }
}
const TYPE_LABEL = { lesson: 'leçon', qcm: 'quiz', predict: 'prédire', lines: 'ligne à ligne', code: 'programme', bug: 'bug', shell: 'terminal' };

/* ---------- vues ---------- */
function view(route) {
  const main = els.main;
  if (UI.Exam) UI.Exam.leave();
  if (UI.Oral) UI.Oral.leave();
  UI.clear(main);
  for (const a of els.act.querySelectorAll('.act')) a.classList.toggle('on', a.dataset.view === route.view || (route.view === 'c' && a.dataset.view === 'parcours') || (route.view === 'accueil' && a.dataset.view === 'parcours') || (route.view === 'examen' && a.dataset.view === 'examens') || (route.view === 'saut' && a.dataset.view === 'parcours'));
  els.app.classList.toggle('no-side', !['parcours', 'c', 'accueil'].includes(route.view));
  renderSide(route.view === 'c' ? { ch: route.a, ex: route.b } : null);
  if (UI.Ascii) UI.Ascii.context(route);
  switch (route.view) {
    case 'c': if (route.b) exercisePage(route.a, route.b); else chapterPage(route.a); break;
    case 'fiches': fichesPage(route.a); break;
    case 'revisions': revisionsPage(); break;
    case 'bac-a-sable': sandboxPage(); break;
    case 'examens': UI.Exam.listPage(main); break;
    case 'examen': UI.Exam.examPage(main, route.a); break;
    case 'saut': UI.Exam.skipPage(main, route.a); break;
    case 'oral': UI.Oral.page(main); break;
    case 'progression': progressPage(); break;
    case 'reglages': settingsPage(); break;
    default: homePage();
  }
  main.scrollTop = 0;
  window.scrollTo(0, 0);
}

function nextUndone() {
  for (const ch of Content.chapters) {
    if (!unlocked(ch)) break;
    for (const x of ch.items) if (S.exStatus(x.id) !== 'done') return { ch, x };
  }
  return null;
}

function homePage() {
  const main = els.main;
  const g = S.global();
  const nx = nextUndone();
  const started = Object.keys(S.state.ex).length > 0;
  main.appendChild(h('div.page',
    h('h1', 'Révisions de C'),
    h('p.lead', 'Un parcours guidé pour réviser l\'examen de C (sur papier) : on repart de zéro, ligne par ligne, puis des programmes de plus en plus longs. Le code tourne directement ici, dans un simulateur fidèle à gcc sous Linux, avec la mémoire visible pas à pas.'),
    h('div.home-cards',
      h('div.card.card-main',
        h('div.card-t', started ? 'Reprendre' : 'Commencer'),
        nx ? h('p', `Chapitre ${nx.ch.num} — ${nx.ch.title}`, h('br'), h('strong', nx.x.title)) : h('p', 'Tout le contenu disponible est terminé. Les révisions t\'attendent !'),
        nx ? h('a.btn.btn-primary', { href: '#e-' + nx.x.id }, UI.icon('play'), started ? 'Continuer' : 'C\'est parti') : h('a.btn.btn-primary', { href: '#revisions' }, 'Réviser')),
      h('div.card',
        h('div.card-t', 'Maîtrise du C'),
        h('div.big', UI.pct(g)),
        UI.masteryBar(g, S.potential(), '.big-bar', 1),
        h('div.forget', forgetting(false)),
        h('p.muted', 'Calculée sur tout le programme de l\'examen : réussite, nombre d\'exercices différents réussis, et oubli (une notion non revue depuis un moment perd des points, ', h('a', { href: '#progression' }, 'voir pourquoi'), ').')),
      h('div.card',
        h('div.card-t', 'Comment ça marche'),
        h('ul.plain',
          h('li', 'Chaque chapitre suit un TP du prof, du plus simple au plus long.'),
          h('li', 'Les chapitres s\'ouvrent au fur et à mesure (60 % du précédent).'),
          h('li', 'Les explications sont très détaillées au début, puis de plus en plus courtes.'),
          h('li', 'Le bouton « Exécuter » compile avec gcc et lance ton programme ; l\'onglet « Mémoire » montre la pile et le tas à chaque instruction.'),
          h('li', 'Tu connais déjà un chapitre ? Son test de saut le valide en quelques minutes.'))),
      h('div.card',
        h('div.card-t', 'Examens blancs'),
        h('p.muted', 'Les deux annales, en 1 h 30 chronométrées et sur « papier », corrigées par le simulateur.'),
        h('a.btn', { href: '#examens' }, UI.icon('exam'), 'Voir les examens')),
      h('div.card',
        h('div.card-t', 'Oral'),
        h('p.muted', '10 questions posées à voix haute, auxquelles tu réponds en parlant : Claude corrige, relance si besoin, puis fait le bilan.'),
        h('a.btn', { href: '#oral' }, UI.icon('mic'), 'Passer un oral'))
    )));
}

function chapterPage(chId) {
  const ch = Content.ch(chId);
  const main = els.main;
  if (!ch) { main.appendChild(h('div.page', h('h1', 'Chapitre introuvable'))); return; }
  const page = h('div.page');
  page.appendChild(h('div.crumb', h('a', { href: '#parcours' }, 'Parcours'), ' / ', `Chapitre ${ch.num}`));
  page.appendChild(h('h1', ch.title));
  if (ch.intro) page.appendChild(h('div.md', { html: UI.md(ch.intro) }));
  if (!unlocked(ch)) {
    page.appendChild(h('div.callout.callout-attention', h('div.callout-t', 'Chapitre verrouillé'), h('p', 'Termine au moins 60 % du chapitre précédent pour l\'ouvrir. Si tu connais déjà ces notions, passe le test de saut ci-dessous, ou ouvre tous les chapitres dans les réglages.')));
  }
  if (!ch.items.length) page.appendChild(h('p.muted', 'Ce chapitre arrive bientôt (version d\'aperçu).'));
  const list = h('div.ch-list');
  ch.items.forEach((x, i) => {
    const s = S.exStatus(x.id);
    list.appendChild(h('a.ch-item' + (unlocked(ch) ? '' : '.locked'), { href: unlocked(ch) ? '#e-' + x.id : null },
      h('span.ch-n', String(i + 1)), h('span.side-st.st-' + (s || 'none')), h('span.ch-title', x.title), h('span.side-type', TYPE_LABEL[x.type] || '')));
  });
  page.appendChild(list);
  if (Content.fiches[ch.id]) page.appendChild(h('p', h('a.btn', { href: '#fiche-' + ch.id }, UI.icon('book'), 'Fiche de révision du chapitre')));
  const skipped = S.state.chapters[ch.id] && S.state.chapters[ch.id].skipped;
  if (skipped) page.appendChild(h('p.muted', 'Chapitre validé par le test de saut.'));
  else if (ch.items.length && S.chapterProgress(ch) < 1 && UI.skipItems(ch).length) {
    const card = h('div.card', h('div.card-t', 'Tu connais déjà ce chapitre ?'),
      h('p.muted', `Passe le test de saut : ${UI.skipItems(ch).length} exercices, sans indice. Avec 80 %, le chapitre est validé et le suivant s'ouvre.`),
      h('a.btn', { href: '#saut-' + ch.id }, UI.icon('next'), 'Test de saut'));
    // chapitre verrouillé : la proposition vient tout de suite après l'avertissement
    if (!unlocked(ch)) page.insertBefore(card, list); else page.appendChild(card);
  }
  main.appendChild(page);
}

function exercisePage(chId, exId) {
  const ch = Content.ch(chId);
  const ex = Content.item(chId, exId);
  const main = els.main;
  if (!ch || !ex) { main.appendChild(h('div.page', h('h1', 'Exercice introuvable'))); return; }
  if (!unlocked(ch)) { location.hash = '#c-' + chId; return; }
  const idx = ch.items.indexOf(ex);
  const prev = ch.items[idx - 1], next = ch.items[idx + 1];
  const nextCh = Content.chapters[Content.chapters.indexOf(ch) + 1];
  const goNext = () => {
    if (next) location.hash = '#e-' + next.id;
    else if (nextCh && unlocked(nextCh) && nextCh.items.length) location.hash = '#c-' + nextCh.id;
    else location.hash = '#c-' + ch.id;
  };
  const wide = ['code', 'bug', 'shell'].includes(ex.type);
  const page = h('div.page' + (wide ? '.page-wide' : ''));
  page.appendChild(h('div.crumb', h('a', { href: '#c-' + ch.id }, `Chapitre ${ch.num} — ${ch.title}`), ` / ${idx + 1} sur ${ch.items.length}`));
  page.appendChild(h('div.ex-head', h('h1', ex.title), h('span.badge', TYPE_LABEL[ex.type] || ex.type), UI.Ascii && UI.Ascii.needs(ex) ? UI.Ascii.chip() : null));
  const holder = h('div');
  // ouvert depuis la page Révisions : on repart du code de départ (au premier affichage seulement)
  let revise = UI.reviseOnce === ex.id;
  UI.reviseOnce = null;
  const render = () => {
    UI.clear(holder);
    const fn = UI.Ex[ex.type === 'bug' ? 'code' : ex.type];
    if (!fn) { holder.appendChild(h('p', 'Type d\'exercice inconnu.')); return; }
    holder.appendChild(fn(ex, (ok, again) => { renderStatus(); if (again) render(); else goNext(); renderSide({ ch: ch.id, ex: ex.id }); }, { paper: paperFor(ex, ch), revise }));
    revise = false;
  };
  render();
  page.appendChild(holder);
  page.appendChild(h('div.ex-nav',
    prev ? h('a.btn', { href: '#e-' + prev.id }, UI.icon('prev'), 'Précédent') : h('span'),
    next ? h('a.btn', { href: '#e-' + next.id }, 'Passer', UI.icon('next')) : h('span')));
  main.appendChild(page);
}

function fichesPage(chId) {
  const main = els.main;
  const page = h('div.page');
  if (!chId) {
    page.appendChild(h('h1', 'Fiches de révision'));
    page.appendChild(h('p.lead', 'Une fiche par chapitre : l\'essentiel à savoir par cœur pour l\'examen sur papier.'));
    const list = h('div.ch-list');
    for (const ch of Content.chapters) {
      const f = Content.fiches[ch.id];
      list.appendChild(h('a.ch-item' + (f ? '' : '.locked'), { href: f ? '#fiche-' + ch.id : null }, h('span.ch-n', String(ch.num)), h('span.ch-title', ch.title), h('span.side-type', f ? '' : 'bientôt')));
    }
    page.appendChild(list);
  } else {
    const ch = Content.ch(chId);
    page.appendChild(h('div.crumb', h('a', { href: '#fiches' }, 'Fiches'), ' / ', `Chapitre ${ch ? ch.num : ''}`));
    page.appendChild(h('h1', ch ? ch.title : ''));
    page.appendChild(h('div.md.fiche', { html: UI.md(Content.fiches[chId] || 'Fiche à venir.') }));
  }
  main.appendChild(page);
}

/* « Je maîtrise déjà les chapitres 1 à N » : leurs notions sortent des révisions et comptent comme acquises */
function acquiredSelect() {
  const cur = +(S.state.settings.acquired || 0);
  const opts = [h('option', { value: '0', selected: !cur }, 'Aucun : tout compte normalement')];
  for (const c of Content.chapters) if (c.items.length) opts.push(h('option', { value: String(c.num), selected: cur === c.num }, c.num === 1 ? 'Le chapitre 1' : `Les chapitres 1 à ${c.num}`));
  return h('select.sel', { 'aria-label': 'Chapitres que je maîtrise déjà', onchange: (e) => { S.setAcquired(+e.target.value || 0); renderStatus(); route(); } }, opts);
}
function acquiredText() {
  const n = +(S.state.settings.acquired || 0);
  return n ? (n === 1 ? 'le chapitre 1' : `les chapitres 1 à ${n}`) : '';
}

/* l'exercice à refaire pour réviser une notion : toujours dans la partie du parcours que tu as déjà faite
   (jusqu'à l'exercice le plus loin que tu aies tenté). D'abord un exercice réussi que tu n'as pas refait depuis
   longtemps, puis un exercice commencé, puis un exercice que tu as sauté ; les exercices de terminal en dernier. */
function revisionPick(skId) {
  const all = Content.all();
  const pos = new Map(all.map((x, i) => [x.id, i]));
  let furthest = -1;
  for (const [id, e] of Object.entries(S.state.ex)) if (pos.has(id) && (e.tries || e.status)) furthest = Math.max(furthest, pos.get(id));
  const ex = (x) => S.state.ex[x.id] || {};
  const rank = (x) => (ex(x).status === 'done' ? 0 : ex(x).tries ? 2 : 4) + (x.type === 'shell' ? 1 : 0);
  const cands = all.filter((x) => x.type !== 'lesson' && (x.skills || []).includes(skId) && pos.get(x.id) <= furthest && unlocked(x.ch));
  cands.sort((a, b) => rank(a) - rank(b) || (ex(a).t || 0) - (ex(b).t || 0));
  return cands[0] || null;
}
UI.revisionPick = revisionPick;

function revisionsPage() {
  const main = els.main;
  const page = h('div.page');
  page.appendChild(h('h1', 'Révisions'));
  page.appendChild(h('p.lead', 'Les notions que tu as réussies mais pas revues depuis un moment : refaire un exercice maintenant les ancre pour l\'examen (répétition espacée).'));
  page.appendChild(h('div.card.acq-card', h('div.card-t', 'Chapitres que tu maîtrises déjà'),
    h('p.muted', 'Leurs notions ne passent plus en révision, ne s\'oublient plus et comptent comme acquises (100 %) dans ta maîtrise. Tu peux revenir en arrière quand tu veux.'),
    acquiredSelect()));
  const due = Content.skills.filter((s) => S.skill(s.id).due);
  if (!due.length) page.appendChild(h('p.muted', 'Rien à réviser pour l\'instant. Continue le parcours : les révisions apparaîtront ici au bon moment.'));
  for (const sk of due) {
    const m = S.skill(sk.id);
    const pick = revisionPick(sk.id);
    const gain = S.gain(sk.id);
    page.appendChild(h('div.rev-item', h('div', h('strong', sk.name), h('div.muted', `retenu à ${UI.pct(m.retention)} — maîtrise ${UI.pct(m.mastery)}` + (gain >= 0.0005 ? ` — la réviser te rapporte ${UI.pts(gain)}` : '')),
      pick ? h('div.rev-ex', `Chapitre ${pick.ch.num} : ${pick.title}`) : null),
      pick ? h('a.btn.btn-primary', { href: '#e-' + pick.id, onclick: () => { UI.reviseOnce = pick.id; } }, 'Réviser') : ''));
  }
  main.appendChild(page);
}

let sandboxWs = null;
/* ouvre un code (d'une leçon, d'un exercice « prédire ») dans le bac à sable */
UI.openSandbox = function (code) {
  S.state.sandbox = code;
  S.changed();
  if (sandboxWs) sandboxWs.code = code;
  location.hash = '#bac-a-sable';
};
function sandboxPage() {
  const main = els.main;
  const page = h('div.page.page-wide');
  page.appendChild(h('h1', 'Bac à sable'));
  page.appendChild(h('p.lead', 'Écris n\'importe quel programme C, compile-le, exécute-le et regarde sa mémoire. Le terminal accepte aussi gcc, ./prog, echo $?, ls, cat, valgrind…'));
  if (!sandboxWs) {
    sandboxWs = new UI.Workspace({ file: 'main.c', code: S.state.sandbox || '#include <stdio.h>\n\nint main(void)\n{\n    printf("Bonjour !\\n");\n    return 0;\n}\n', onChange: (v) => { S.state.sandbox = v; clearTimeout(sandboxPage.t); sandboxPage.t = setTimeout(() => S.changed(), 1500); } });
  }
  page.appendChild(sandboxWs.el);
  main.appendChild(page);
}

function progressPage() {
  const main = els.main;
  const page = h('div.page');
  const g = S.global();
  page.appendChild(h('h1', 'Progression'));
  const pot = S.potential();
  page.appendChild(h('div.card', h('div.card-t', 'Maîtrise globale du C'), h('div.big', UI.pct(g)), UI.masteryBar(g, pot, '.big-bar', 1),
    r1(pot) - r1(g) >= 0.0009 ? h('div.bar-leg', h('span.bar-leg-fill', `maîtrise : ${UI.pct1(g)}`), h('span.bar-leg-pot', `à regagner en révisant : ${UI.pts(r1(pot) - r1(g))}`)) : null,
    h('p.muted', 'Pour chaque notion : maîtrise = réussite × couverture × (0,6 + 0,4 × mémoire). La réussite favorise tes derniers essais ; la couverture compte les exercices différents réussis ; la mémoire baisse avec le temps et remonte quand tu révises. La maîtrise globale est la moyenne des notions, pondérée par leur importance à l\'examen.')));
  page.appendChild(h('div.card', { id: 'oubli' }, h('div.card-t', 'L\'oubli : pourquoi ton pourcentage baisse quand tu ne travailles pas'),
    h('div.forget', forgetting(true)),
    h('p', 'Le pourcentage estime ce que tu sauras ', h('strong', 'le jour de l\'examen'), ', donc il tient compte de l\'oubli. Chaque notion a une ', h('strong', 'durée de mémorisation'), ' D (3 jours au départ). Sa mémoire vaut 2', h('sup', '−t/D'), ', où t est le nombre de jours depuis ta dernière réussite : elle est divisée par 2 tous les D jours.'),
    h('p', 'L\'oubli ne peut enlever que 40 % d\'une notion : les 60 % restants sont acquis. Une révision réussie, faite après au moins la moitié de D, ', h('strong', 'double D'), ' (jusqu\'à 120 jours) ; une erreur le divise par 2. En révisant régulièrement, de façon espacée, ton pourcentage baisse donc de moins en moins vite d\'un jour à l\'autre.')));
  let lastCh = null;
  const tbl = h('div.skills');
  for (const sk of Content.skills) {
    const ch = Content.ch(sk.ch);
    if (sk.ch !== lastCh) { lastCh = sk.ch; tbl.appendChild(h('div.sk-ch', ch ? `Chapitre ${ch.num} — ${ch.title}` : '')); }
    const m = S.skill(sk.id);
    tbl.appendChild(h('div.sk-row',
      h('span.sk-name', sk.name, h('span.sk-w', ` ×${sk.w}`)),
      UI.masteryBar(m.mastery, m.potential),
      h('span.sk-p', m.seen ? UI.pct(m.mastery) : '—'),
      h('span.sk-detail.muted', m.acquired ? `acquise : tu as indiqué maîtriser ${acquiredText()} (modifiable dans Réglages ou Révisions)` : m.seen ? `réussite ${UI.pct(m.accuracy)} · couverture ${UI.pct(m.coverage)} · mémoire ${UI.pct(m.retention)} (divisée par 2 tous les ${fmtDays(m.half)})` + (S.gain(sk.id) >= 0.0005 ? ` · en la révisant : ${UI.pts(S.gain(sk.id))} sur ta maîtrise globale` : '') : 'pas encore travaillé')));
  }
  page.appendChild(tbl);
  main.appendChild(page);
}

const fmtDays = (d) => `${String(Math.round(d * 10) / 10).replace('.', ',')} jour${d >= 2 ? 's' : ''}`;

function settingsPage() {
  const main = els.main;
  const page = h('div.page');
  page.appendChild(h('h1', 'Réglages'));
  const date = h('input', { type: 'date', value: S.state.examDate || '' });
  page.appendChild(h('div.card', h('div.card-t', 'Date de l\'examen'), h('p.muted', 'Pour afficher le compte à rebours et organiser les révisions.'),
    h('div.row', date, h('button.btn.btn-primary', { onclick: () => { S.state.examDate = date.value || null; S.changed(); renderStatus(); } }, 'Enregistrer'))));
  const allOpen = h('input', { type: 'checkbox', checked: !!S.state.settings.allOpen, onchange: (e) => { S.state.settings.allOpen = e.target.checked; S.changed(); } });
  page.appendChild(h('div.card', h('div.card-t', 'Chapitres'), h('label.row', allOpen, 'Ouvrir tous les chapitres sans attendre (si tu connais déjà le début)')));
  page.appendChild(h('div.card', h('div.card-t', 'Chapitres que tu maîtrises déjà'),
    h('p.muted', 'Leurs notions ne passent plus en révision, ne s\'oublient plus et comptent comme acquises (100 %) dans ta maîtrise. Les exercices restent disponibles.'),
    acquiredSelect()));
  const paperSel = h('select.sel', { onchange: (e) => { S.state.settings.paper = e.target.value; S.changed(); } },
    [['auto', 'Progressif (conseillé) : à partir du chapitre 9, et pour les notions que tu maîtrises'], ['always', 'Toujours'], ['never', 'Jamais']].map(([v, t]) => h('option', { value: v, selected: (S.state.settings.paper || 'auto') === v }, t)));
  page.appendChild(h('div.card', h('div.card-t', 'Mode papier'), h('p.muted', 'L\'examen est sur papier : pas de couleurs, pas de compilation. En mode papier, un exercice de programmation se rend comme une copie, avant de pouvoir l\'exécuter.'), paperSel));
  const ta = h('textarea.export', { rows: 4, spellcheck: 'false', placeholder: 'Colle ici une sauvegarde pour la restaurer' });
  const msg = h('p.muted');
  page.appendChild(h('div.card', h('div.card-t', 'Sauvegarde'),
    h('p.muted', S.db ? 'Ta progression est enregistrée en ligne (dans Claude) et dans ce navigateur.' : 'Ta progression est enregistrée dans ce navigateur. Pour la transférer (autre ordinateur, version du dépôt GitHub), copie le texte de sauvegarde et colle-le de l\'autre côté.'),
    h('div.row',
      h('button.btn', { onclick: async () => { ta.value = S.exportText(); ta.select(); try { await navigator.clipboard.writeText(ta.value); msg.textContent = 'Sauvegarde copiée dans le presse-papiers.'; } catch (e) { msg.textContent = 'Sélectionne le texte et copie-le (Ctrl+C).'; } } }, 'Exporter (copier le texte)'),
      h('button.btn', { onclick: () => { try { S.importText(ta.value); msg.textContent = 'Sauvegarde restaurée.'; renderStatus(); } catch (e) { msg.textContent = e.message; } } }, 'Importer le texte collé')),
    ta, msg));
  const resetBox = h('div');
  page.appendChild(h('div.card', h('div.card-t', 'Recommencer à zéro'), resetBox,
    h('button.btn.btn-danger', { onclick: () => UI.confirmBox(resetBox, 'Effacer toute ta progression ?', () => { S.reset(); renderStatus(); }) }, 'Tout effacer')));
  main.appendChild(page);
}

/* ---------- navigation par #ancre ---------- */
function route() {
  // ancres simples (#parcours, #c-env, #e-env-intro, #fiche-env…) : seules celles-ci passent dans l'adresse
  let hsh = decodeURIComponent((location.hash || '').replace(/^#/, ''));
  if (hsh.startsWith('/')) {
    // ancien format « #/c/env/env-intro »
    const p = hsh.slice(1).split('/');
    hsh = p[0] === 'c' ? (p[2] ? 'e-' + p[2] : 'c-' + p[1]) : p[0] === 'fiches' && p[1] ? 'fiche-' + p[1] : p[0];
  }
  let r;
  if (hsh.startsWith('e-')) {
    const id = hsh.slice(2);
    const ch = Content.chapters.find((c) => c.items.some((x) => x.id === id));
    r = { view: 'c', a: ch ? ch.id : '?', b: id };
  } else if (hsh.startsWith('c-')) r = { view: 'c', a: hsh.slice(2) };
  else if (hsh.startsWith('fiche-')) r = { view: 'fiches', a: hsh.slice(6) };
  else if (hsh.startsWith('examen-')) r = { view: 'examen', a: hsh.slice(7) };
  else if (hsh.startsWith('saut-')) r = { view: 'saut', a: hsh.slice(5) };
  else r = { view: !hsh || hsh === 'parcours' ? 'accueil' : hsh };
  try { view(r); } catch (e) {
    console.error(e);
    UI.clear(els.main);
    els.main.appendChild(h('div.page', h('h1', 'Oups'), h('p', 'Une erreur est survenue en affichant cette page : ' + (e.message || e))));
  }
}

UI.route = route;

function start() {
  S.load();
  // un exercice ligne par ligne terminé compte désormais comme validé, même avec des erreurs en route :
  // les résultats déjà enregistrés (ils ne le sont qu'à la fin du programme) passent à « fait »
  let upgraded = false;
  const regrade = [];
  for (const x of Content.all()) {
    const e = S.state.ex[x.id];
    if (!e || !e.tries || e.status === 'done') continue;
    if (x.type === 'lines') { e.validated = true; e.status = 'done'; upgraded = true; }
    // exercice de code réussi avec des indices : il est désormais validé. Un essai raté est noté 0,7 au plus,
    // donc au-dessus c'était une réussite ; sinon on revérifie le dernier code enregistré
    else if ((x.type === 'code' || x.type === 'bug') && e.hints) {
      if (e.best > 0.7 + 1e-9) { e.validated = true; e.status = 'done'; upgraded = true; } else if (e.code) regrade.push([x, e]);
    }
  }
  if (upgraded) S.changed();
  // les revérifications compilent et exécutent du code : une par une, sans bloquer l'affichage
  const next = () => {
    const it = regrade.shift();
    if (!it) return;
    try { if (UI.gradeExercise(it[0], it[1].code).allOk) { it[1].validated = true; it[1].status = 'done'; S.changed(); } } catch (err) { console.error(err); }
    setTimeout(next, 30);
  };
  setTimeout(next, 300);
  layout();
  S.on((st, why) => {
    renderStatus();
    if (why === 'remote') { route(); return; }
    // pastilles de la barre latérale (exercice réussi, chapitre débloqué…)
    clearTimeout(sideTimer);
    sideTimer = setTimeout(() => { if (!els.app.classList.contains('no-side')) renderSide(sideCur); }, 150);
  });
  S.statusListeners.push(() => renderStatus());
  window.addEventListener('hashchange', route);
  route();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

})(typeof globalThis !== 'undefined' ? globalThis : this);
