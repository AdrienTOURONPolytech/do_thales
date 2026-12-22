/* Révisions Systèmes : l'application (navigation, vues, barre de progression). */
(function (G) {
'use strict';
const UI = G.UI;
const h = UI.h;
const S = UI.Store;

/* ---------- contenu ---------- */
const Content = UI.Content = {
  parts: G.CONTENT_PARTS || [],
  chapters: G.CONTENT_CHAPTERS || [],
  skills: G.CONTENT_SKILLS || [],
  fiches: G.CONTENT_FICHES || {},
  ch(id) { return this.chapters.find((c) => c.id === id); },
  item(chId, id) { const c = this.ch(chId); return c ? c.items.find((x) => x.id === id) : null; },
  all() { const out = []; for (const c of this.chapters) for (const x of c.items) out.push(Object.assign({ ch: c }, x)); return out; },
  exercisesForSkill(sk) { return this.all().filter((x) => x.type !== 'lesson' && (x.skills || []).includes(sk)); },
  skill(id) { return this.skills.find((s) => s.id === id); },
  of(part) { return this.chapters.filter((c) => c.part === part); }
};
// « Intro 3 », « Prog 3 » : chaque partie a sa numérotation
UI.chName = (ch) => `${Content.parts.find((p) => p.id === ch.part).short} ${ch.num}`;
// partie montrée dans le menu : celle qu'on a choisie, sinon celle du dernier exercice travaillé
const partOn = () => {
  if (S.state.part) return S.state.part;
  let best = null, t = 0;
  for (const c of Content.chapters) for (const x of c.items) { const e = S.state.ex[x.id]; if (e && e.t > t) { t = e.t; best = c.part; } }
  return best || Content.parts[0].id;
};

/* un chapitre est ouvert si le précédent de la même partie est assez avancé (ou passé avec le test de saut) */
function unlocked(ch) {
  const l = Content.of(ch.part), i = l.indexOf(ch);
  if (i <= 0) return true;
  const prev = l[i - 1];
  if (!prev.items.length) return unlocked(prev);
  if (S.state.chapters[prev.id] && S.state.chapters[prev.id].skipped) return true;
  if (S.state.chapters[ch.id] && S.state.chapters[ch.id].skipped) return true;
  return S.chapterProgress(prev) >= 0.6 || S.state.settings.allOpen;
}
UI.unlocked = unlocked;

/* mode papier progressif : les exercices de programmation passent « sur papier » à partir de Prog 6
   (Intro : dès le deuxième programme du même genre, avec ex.paper), et pour les notions déjà maîtrisées à 50 % ; réglable (toujours / jamais), et par exercice */
function paperFor(ex, ch) {
  if (!['code', 'bug', 'asm'].includes(ex.type)) return false;
  const mode = S.state.settings.paper || 'auto';
  if (mode === 'never') return false;
  const e = S.state.ex[ex.id];
  if (e && e.paperOff) return false;
  if (mode === 'always' || ex.paper) return true;
  if (ch && ch.part === 'prog' && ch.num >= 6) return true;
  const sk = ex.skills || [];
  return sk.length > 0 && sk.every((id) => S.skill(id).mastery >= 0.5);
}
UI.paperFor = paperFor;

/* ---------- structure de la page ---------- */
const VIEWS = [
  ['parcours', 'Parcours', 'map'],
  ['td', 'Le TD', 'list'],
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
  UI.Memo.mount();
}

function renderStatus() {
  const g = S.global();
  const st = els.status;
  UI.clear(st);
  const bar = h('div.st-bar', h('div.st-fill', { style: { width: Math.max(1, g * 100).toFixed(1) + '%' } }));
  st.appendChild(h('a.st-item.st-mastery', { href: '#progression', title: 'Ta maîtrise, sur tout le programme de l\'examen' }, h('span', 'Maîtrise'), bar, h('strong', UI.pct(g))));
  const due = Content.skills.filter((s) => S.skill(s.id).due).length;
  if (due) st.appendChild(h('a.st-item', { href: '#revisions' }, UI.icon('review'), `${due} notion${due > 1 ? 's' : ''} à réviser`));
  st.appendChild(h('div.st-sp'));
  if (S.state.examDate) {
    const d = Math.ceil((new Date(S.state.examDate + 'T08:00:00') - Date.now()) / 86400000);
    if (d >= 0) st.appendChild(h('a.st-item', { href: '#reglages' }, UI.icon('exam'), d === 0 ? 'Examen aujourd\'hui' : `Examen dans ${d} jour${d > 1 ? 's' : ''}`));
  } else {
    // date exacte inconnue : on affiche la période annoncée tant qu'elle n'est pas passée
    const w = G.CONTENT_EXAM_PERIOD;
    const d = w ? Math.ceil((new Date(w.from + 'T08:00:00') - Date.now()) / 86400000) : -1;
    st.appendChild(h('a.st-item' + (w && d > 0 ? '' : '.st-dim'), { href: '#reglages', title: 'Indique la date exacte dans les réglages' }, UI.icon('exam'),
      w && d > 0 ? h('span', 'Examen ', h('span.no-m', `${w.label} : dans ${d} jour${d > 1 ? 's' : ''}`), h('span.only-m', `dans ${d} j`), ' au plus tôt') : w && Date.now() < new Date(w.to + 'T20:00:00') ? `Examen ${w.label}` : 'Date d\'examen ?'));
  }
  const sync = { local: 'Sauvegardé dans ce navigateur', sync: 'Synchronisation…', ok: 'Sauvegardé en ligne', err: 'Échec de la sauvegarde en ligne' }[S.syncStatus] || '';
  st.appendChild(h('span.st-item.st-dim', sync));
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
  const side = els.side, cc = cur && Content.ch(cur.ch), on = cc ? cc.part : partOn(), part = Content.parts.find((p) => p.id === on);
  UI.clear(side);
  side.appendChild(h('div.side-parts', { role: 'group', 'aria-label': 'Partie du parcours' }, Content.parts.map((p) => h('button.side-part' + (p.id === on ? '.on' : ''), { type: 'button', 'aria-pressed': p.id === on, title: p.title, onclick: () => { S.state.part = p.id; S.changed(); if (cc && cc.part !== p.id) location.hash = '#parcours'; else renderSide(cur); } }, p.short, h('span.side-p', UI.pct(S.global(p.id)))))));
  side.appendChild(h('div.side-t', part.title));
  for (const ch of Content.of(on)) {
    const gr = part.groups.find((x) => x.from === ch.num);
    if (gr) side.appendChild(h('div.side-g', h('span', gr.title), h('span', gr.note)));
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
const TYPE_LABEL = { lesson: 'leçon', qcm: 'quiz', predict: 'prédire', lines: 'ligne à ligne', code: 'programme', bug: 'bug', shell: 'terminal', gantt: 'ordonnancement', calc: 'calcul', asm: 'assembleur' };

/* ---------- vues ---------- */
function view(route) {
  const main = els.main;
  if (UI.Exam) UI.Exam.leave();
  if (UI.Oral) UI.Oral.leave();
  UI.clear(main);
  for (const a of els.act.querySelectorAll('.act')) a.classList.toggle('on', a.dataset.view === route.view || (route.view === 'c' && a.dataset.view === 'parcours') || (route.view === 'accueil' && a.dataset.view === 'parcours') || (route.view === 'examen' && a.dataset.view === 'examens') || (route.view === 'memo' && a.dataset.view === 'fiches') || (route.view === 'saut' && a.dataset.view === 'parcours'));
  els.app.classList.toggle('no-side', !['parcours', 'c', 'accueil'].includes(route.view));
  renderSide(route.view === 'c' ? { ch: route.a, ex: route.b } : null);
  UI.Memo.context(route);
  switch (route.view) {
    case 'c': if (route.b) exercisePage(route.a, route.b); else chapterPage(route.a); break;
    case 'td': UI.tdPage(main); break;
    case 'memo': UI.memoPage(main); break;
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

function nextUndone(part) {
  for (const ch of Content.of(part)) {
    if (!unlocked(ch)) break;
    for (const x of ch.items) if (S.exStatus(x.id) !== 'done') return { ch, x };
  }
  return null;
}

function homePage() {
  const main = els.main;
  const g = S.global();
  // une carte par partie : où on en est, et la suite
  const partCard = (p) => {
    const nx = nextUndone(p.id), m = S.global(p.id), started = Content.of(p.id).some((c) => c.items.some((x) => S.state.ex[x.id]));
    return h('div.card.card-main',
      h('div.card-t', p.title),
      nx ? h('p', `${UI.chName(nx.ch)} — ${nx.ch.title}`, h('br'), h('strong', nx.x.title)) : h('p', 'Tout le parcours est terminé. Les révisions t\'attendent !'),
      h('div.home-m', h('div.st-bar.big-bar', h('div.st-fill', { style: { width: Math.max(1, m * 100) + '%' } })), h('span', `maîtrise ${UI.pct(m)}`)),
      nx ? h('a.btn.btn-primary', { href: '#e-' + nx.x.id, onclick: () => { S.state.part = p.id; S.changed(); } }, UI.icon('play'), started ? 'Continuer' : 'Commencer') : h('a.btn.btn-primary', { href: '#revisions' }, 'Réviser'));
  };
  main.appendChild(h('div.page',
    h('h1', 'Révisions de Systèmes'),
    h('p.lead', 'Un parcours guidé pour réviser l\'examen sur papier, en deux parties : Introduction Système (binaire, flottants, caractères, mémoire, assembleur RISC-V) et Programmation Système (processus, fork, signaux, tubes, sémaphores, threads). Dans chaque partie, on suit d\'abord tout le TD et son corrigé, puis le reste du cours. Pas de par cœur : on apprend en manipulant. Les calculs sont corrigés étape par étape, et le C comme l\'assembleur tournent directement ici.'),
    h('div.home-cards',
      Content.parts.map(partCard),
      h('div.card',
        h('div.card-t', 'Maîtrise globale'),
        h('div.big', UI.pct(g)),
        h('p.muted', 'Moyenne des deux parties : réussite, nombre d\'exercices différents réussis, et oubli (une notion non revue depuis longtemps perd des points).'),
        h('a.btn', { href: '#progression' }, UI.icon('chart'), 'Voir le détail')),
      h('div.card',
        h('div.card-t', 'Le TD, question par question'),
        h('div.big', `${UI.tdProgress().ok} / ${UI.tdProgress().n}`),
        h('p.muted', 'Toutes les questions des deux TD, avec l\'exercice qui y répond. C\'est presque sûr que le contrôle porte dessus.'),
        h('a.btn', { href: '#td' }, UI.icon('list'), 'Voir les TD')),
      h('div.card',
        h('div.card-t', 'Examens blancs'),
        h('p.muted', 'Des sujets inventés à partir des TD et du cours (pas d\'annale dans le dépôt), en 1 h 30 chronométrées et sur « papier », corrigés par le simulateur.'),
        h('a.btn', { href: '#examens' }, UI.icon('exam'), 'Voir les examens')),
      h('div.card',
        h('div.card-t', 'Oral'),
        h('p.muted', '10 questions posées à voix haute, auxquelles tu réponds en parlant : Claude corrige, relance si besoin, puis fait le bilan.'),
        h('a.btn', { href: '#oral' }, UI.icon('mic'), 'Passer un oral')),
      h('div.card',
        h('div.card-t', 'Aide-mémoire'),
        h('p.muted', 'Conversions, IEEE 754, sections, instructions RISC-V, et toutes les fonctions du cours avec leur prototype. Il est aussi à côté de chaque exercice.'),
        h('a.btn', { href: '#memo' }, UI.icon('book'), 'Ouvrir l\'aide-mémoire')),
      h('div.card.card-wide',
        h('div.card-t', 'Comment ça marche'),
        h('ul.plain',
          h('li', 'Chaque chapitre suit le cours et les TD, et les solutions sont écrites comme dans le corrigé du prof (sauf pour les parties 2 et 3 du TD d\'Intro, qui n\'ont pas de corrigé dans le dépôt).'),
          h('li', 'Les chapitres s\'ouvrent au fur et à mesure (60 % du précédent), séparément dans chaque partie : tu peux avancer sur les deux en parallèle.'),
          h('li', 'Pour les calculs, fais-les sur une feuille puis tape ta réponse : la correction montre toutes les étapes, et de nouveaux énoncés sont tirés au hasard.'),
          h('li', 'Les explications sont très détaillées au début, puis de plus en plus courtes.'),
          h('li', 'Le bouton « Exécuter » compile avec gcc et lance ton programme ; l\'onglet « Pas à pas » montre chaque processus instruction par instruction, l\'onglet « Processus » l\'arbre en direct.'),
          h('li', 'Tu connais déjà un chapitre ? Son test de saut le valide en quelques minutes.')))
    )));
}

function chapterPage(chId) {
  const ch = Content.ch(chId);
  const main = els.main;
  if (!ch) { main.appendChild(h('div.page', h('h1', 'Chapitre introuvable'))); return; }
  const page = h('div.page');
  page.appendChild(h('div.crumb', h('a', { href: '#parcours' }, 'Parcours'), ' / ', UI.chName(ch)));
  page.appendChild(h('h1', ch.title));
  if (ch.intro) page.appendChild(h('div.md', { html: UI.md(ch.intro) }));
  if (!unlocked(ch)) {
    page.appendChild(h('div.callout.callout-attention', h('div.callout-t', 'Chapitre verrouillé'), h('p', 'Termine au moins 60 % du chapitre précédent pour l\'ouvrir. Si tu connais déjà ces notions, passe le test de saut ci-dessous, ou ouvre tous les chapitres dans les réglages.')));
  }
  if (!ch.items.length) page.appendChild(h('p.muted', 'Ce chapitre arrive bientôt.'));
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
  const nextCh = Content.of(ch.part)[ch.num]; // le suivant dans la même partie
  const goNext = () => {
    if (next) location.hash = '#e-' + next.id;
    else if (nextCh && unlocked(nextCh) && nextCh.items.length) location.hash = '#c-' + nextCh.id;
    else location.hash = '#c-' + ch.id;
  };
  const wide = ['code', 'bug', 'shell', 'gantt', 'asm'].includes(ex.type);
  const page = h('div.page' + (wide ? '.page-wide' : ''));
  page.appendChild(h('div.crumb', h('a', { href: '#c-' + ch.id }, `${UI.chName(ch)} — ${ch.title}`), ` / ${idx + 1} sur ${ch.items.length}`));
  page.appendChild(h('div.ex-head', h('h1', ex.title), h('span.badge', TYPE_LABEL[ex.type] || ex.type), ['code', 'bug', 'lines', 'calc', 'asm'].includes(ex.type) ? UI.Memo.chip() : ''));
  const holder = h('div');
  const render = () => {
    UI.clear(holder);
    const fn = UI.Ex[ex.type === 'bug' ? 'code' : ex.type];
    if (!fn) { holder.appendChild(h('p', 'Type d\'exercice inconnu.')); return; }
    holder.appendChild(fn(ex, (ok, again) => { renderStatus(); if (again) render(); else goNext(); renderSide({ ch: ch.id, ex: ex.id }); }, { paper: paperFor(ex, ch) }));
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
    page.appendChild(h('p.lead', 'Une fiche par chapitre : l\'essentiel à relire avant l\'examen sur papier.'));
    const list = h('div.ch-list');
    list.appendChild(h('a.ch-item', { href: '#memo' }, h('span.ch-n', UI.icon('book')), h('span.ch-title', 'Aide-mémoire : tables de conversion, IEEE 754, RISC-V, et toutes les fonctions du cours'), h('span.side-type', 'tables')));
    let part = null;
    for (const ch of Content.chapters) {
      if (ch.part !== part) { part = ch.part; list.appendChild(h('div.side-g', h('span', Content.parts.find((p) => p.id === part).title))); }
      const f = Content.fiches[ch.id];
      list.appendChild(h('a.ch-item' + (f ? '' : '.locked'), { href: f ? '#fiche-' + ch.id : null }, h('span.ch-n', String(ch.num)), h('span.ch-title', ch.title), h('span.side-type', f ? '' : 'bientôt')));
    }
    page.appendChild(list);
  } else {
    const ch = Content.ch(chId);
    page.appendChild(h('div.crumb', h('a', { href: '#fiches' }, 'Fiches'), ' / ', ch ? UI.chName(ch) : ''));
    page.appendChild(h('h1', ch ? ch.title : ''));
    page.appendChild(h('div.md.fiche', { html: UI.md(Content.fiches[chId] || 'Fiche à venir.') }));
  }
  main.appendChild(page);
}

function revisionsPage() {
  const main = els.main;
  const page = h('div.page');
  page.appendChild(h('h1', 'Révisions'));
  page.appendChild(h('p.lead', 'Les notions que tu as réussies mais pas revues depuis un moment : refaire un exercice maintenant les ancre pour l\'examen (répétition espacée).'));
  const due = Content.skills.filter((s) => S.skill(s.id).due);
  if (!due.length) page.appendChild(h('p.muted', 'Rien à réviser pour l\'instant. Continue le parcours : les révisions apparaîtront ici au bon moment.'));
  for (const sk of due) {
    const m = S.skill(sk.id);
    const exs = Content.exercisesForSkill(sk.id).filter((x) => x.type !== 'lesson');
    const pick = exs.slice().sort((a, b) => ((S.state.ex[a.id] || {}).t || 0) - ((S.state.ex[b.id] || {}).t || 0))[0];
    page.appendChild(h('div.rev-item', h('div', h('strong', sk.name), h('div.muted', `retenu à ${UI.pct(m.retention)} — maîtrise ${UI.pct(m.mastery)}`)),
      pick ? h('a.btn.btn-primary', { href: '#e-' + pick.id }, 'Réviser') : ''));
  }
  main.appendChild(page);
}

/* ---------- bac à sable : un programme, ou deux (alice.c et bob.c, chacun dans son terminal) ---------- */
const SB1 = '#include <stdio.h>\n#include <unistd.h>\n#include <sys/types.h>\n#include <sys/wait.h>\n\nint main()\n{\n    if (fork() == 0)\n    {\n        printf("Fils : %d\\n", getpid());\n        return 0;\n    }\n    printf("Pere : %d\\n", getpid());\n    wait(NULL);\n    return 0;\n}\n';
const HEAD2 = '#include <stdio.h>\n#include <string.h>\n#include <unistd.h>\n#include <fcntl.h>\n#include <sys/types.h>\n#include <sys/stat.h>\n\nint main()\n{\n    mkfifo("/tmp/tube", 0644);\n';
const SB2 = { 'alice.c': HEAD2 + '    int fd = open("/tmp/tube", O_WRONLY);\n    char *message = "Salut Bob !";\n    write(fd, message, strlen(message)+1);\n    close(fd);\n    return 0;\n}\n', 'bob.c': HEAD2 + '    int fd = open("/tmp/tube", O_RDONLY);\n    char message[128];\n    read(fd, message, 128);\n    printf("%s\\n", message);\n    close(fd);\n    return 0;\n}\n' };
const SBA = '.globl __start\n\n.rodata\n    msg: .string "La somme vaut "\n\n.text\n__start:\n    li t0, 7\n    li t1, 8\n    add t2, t0, t1\n\n    li a0, 4\n    la a1, msg\n    ecall\n\n    li a0, 1\n    mv a1, t2\n    ecall\n\n    li a0, 10\n    ecall\n';
const sandbox = { one: null, two: null, asm: null };
const SBMODES = [['one', 'Un programme C'], ['two', 'Deux programmes (alice.c et bob.c)'], ['asm', 'Assembleur RISC-V'], ['calc', 'Calculs au hasard']];
/* ouvre un code (d'une leçon, d'un exercice « prédire ») dans le bac à sable ; un objet {fichier: code} ouvre deux programmes */
UI.openSandbox = function (code, lang) {
  if (lang === 'asm') { S.state.sandboxAsm = code; S.state.sandboxMode = 'asm'; if (sandbox.asm) sandbox.asm.code = code; }
  else if (typeof code === 'object') { S.state.sandbox2 = Object.assign({}, code); S.state.sandboxMode = 'two'; sandbox.two = null; } else { S.state.sandbox = code; S.state.sandboxMode = 'one'; if (sandbox.one) sandbox.one.code = code; }
  S.changed();
  location.hash = '#bac-a-sable';
};
const SBLEAD = {
  one: 'Écris n\'importe quel programme, lance-le, ouvre d\'autres terminaux avec « + », regarde les processus avec ps ou pstree -p, envoie des signaux avec kill. Tape help dans le terminal pour la liste des commandes.',
  asm: 'Écris un programme pour RISC-V, lance-le, puis suis-le ligne par ligne dans l\'onglet « Pas à pas » : registres et mémoire. Mêmes appels système que dans Jupiter (numéro dans a0, argument dans a1).',
  calc: 'Des énoncés tirés au hasard, autant que tu veux. Fais le calcul sur une feuille, tape ta réponse, et compare avec la correction détaillée. Ces essais ne changent pas ta maîtrise.'
};
function sandboxPage() {
  const main = els.main;
  const mode = S.state.sandboxMode || (S.state.sandboxTwo ? 'two' : 'one');
  const page = h('div.page' + (mode === 'calc' ? '' : '.page-wide'));
  page.appendChild(h('h1', 'Bac à sable'));
  page.appendChild(h('p.lead', SBLEAD[mode] || SBLEAD.one));
  page.appendChild(h('div.row', SBMODES.map(([id, t]) => h('button.btn.btn-small' + (mode === id ? '.on' : ''), { 'aria-pressed': mode === id, onclick: () => { S.state.sandboxMode = id; S.changed(); UI.route(); } }, t))));
  main.appendChild(page);
  if (mode === 'calc') { page.appendChild(UI.calcTrain()); return; }
  if (mode === 'asm') {
    if (!sandbox.asm) sandbox.asm = new UI.AsmBox({ code: S.state.sandboxAsm || SBA, onChange: (v) => { S.state.sandboxAsm = v; S.soon(); } });
    page.appendChild(sandbox.asm.el);
    return;
  }
  const two = mode === 'two';
  if (two && !sandbox.two) {
    const f = S.state.sandbox2 || (S.state.sandbox2 = Object.assign({}, SB2)), names = Object.keys(f);
    sandbox.two = new UI.Workspace({ file: names[0], files: names, code: f[names[0]], extraFiles: f, showSteps: false, terms: names.map((n) => n[0].toUpperCase() + n.slice(1).replace(/\.c$/, '')), onChange: (v, n) => { S.state.sandbox2[n] = v; S.soon(); } });
  }
  if (!two && !sandbox.one) sandbox.one = new UI.Workspace({ file: 'main.c', code: S.state.sandbox || SB1, onChange: (v) => { S.state.sandbox = v; S.soon(); } });
  const ws = two ? sandbox.two : sandbox.one;
  page.appendChild(ws.el);
  if (two) page.appendChild(h('p.muted', 'Clique sur un fichier puis sur « Exécuter » : alice.c se lance dans le terminal « Alice », bob.c dans le terminal « Bob ». Lance les deux pour qu\'ils communiquent.'));
  ws.world.start();
}

function progressPage() {
  const main = els.main;
  const page = h('div.page');
  const g = S.global();
  page.appendChild(h('h1', 'Progression'));
  page.appendChild(h('div.card', h('div.card-t', 'Maîtrise globale'), h('div.big', UI.pct(g)), h('div.st-bar.big-bar', h('div.st-fill', { style: { width: Math.max(1, g * 100) + '%' } })),
    h('p', Content.parts.map((p) => `${p.title} : ${UI.pct(S.global(p.id))}`).join(' · ')),
    h('p.muted', 'Pour chaque notion : maîtrise = réussite × couverture × (0,6 + 0,4 × mémorisation). La réussite favorise tes derniers essais ; la couverture compte les exercices différents réussis ; la mémorisation baisse avec le temps et remonte quand tu révises. La maîtrise d\'une partie est la moyenne de ses notions, pondérée par leur importance dans le TD ; la maîtrise globale est la moyenne des deux parties.')));
  let lastCh = null;
  const tbl = h('div.skills');
  for (const sk of Content.skills) {
    const ch = Content.ch(sk.ch);
    if (sk.ch !== lastCh) { lastCh = sk.ch; tbl.appendChild(h('div.sk-ch', ch ? `${UI.chName(ch)} — ${ch.title}` : '')); }
    const m = S.skill(sk.id);
    tbl.appendChild(h('div.sk-row',
      h('span.sk-name', sk.name, h('span.sk-w', ` ×${sk.w}`)),
      h('div.st-bar', h('div.st-fill', { style: { width: Math.max(0, m.mastery * 100) + '%' } })),
      h('span.sk-p', m.seen ? UI.pct(m.mastery) : '—'),
      h('span.sk-detail.muted', m.seen ? `réussite ${UI.pct(m.accuracy)} · couverture ${UI.pct(m.coverage)} · mémoire ${UI.pct(m.retention)}` : 'pas encore travaillé')));
  }
  page.appendChild(tbl);
  main.appendChild(page);
}

function settingsPage() {
  const main = els.main;
  const page = h('div.page');
  page.appendChild(h('h1', 'Réglages'));
  const date = h('input', { type: 'date', value: S.state.examDate || '' });
  page.appendChild(h('div.card', h('div.card-t', 'Date de l\'examen'), h('p.muted', 'Pour afficher le compte à rebours.' + (G.CONTENT_EXAM_PERIOD ? ` Pour l'instant, on sait seulement que l'examen a lieu ${G.CONTENT_EXAM_PERIOD.label}.` : '')),
    h('div.row', date, h('button.btn.btn-primary', { onclick: () => { S.state.examDate = date.value || null; S.changed(); renderStatus(); } }, 'Enregistrer'))));
  const allOpen = h('input', { type: 'checkbox', checked: !!S.state.settings.allOpen, onchange: (e) => { S.state.settings.allOpen = e.target.checked; S.changed(); } });
  page.appendChild(h('div.card', h('div.card-t', 'Chapitres'), h('label.row', allOpen, 'Ouvrir tous les chapitres sans attendre (si tu connais déjà le début)')));
  const paperSel = h('select.sel', { onchange: (e) => { S.state.settings.paper = e.target.value; S.changed(); } },
    [['auto', 'Progressif (conseillé) : en fin de parcours, et pour les notions que tu maîtrises'], ['always', 'Toujours'], ['never', 'Jamais']].map(([v, t]) => h('option', { value: v, selected: (S.state.settings.paper || 'auto') === v }, t)));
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

/* ---------- le site est mis à jour pendant qu'on travaille ----------
   Dans Claude, la page se recharge alors toute seule. Le code et les copies d'examen sont déjà sauvegardés ;
   on remet en plus les petites réponses en cours (prédire, ligne à ligne…). */
async function keepTyped() {
  for (let k = 0; k < 25 && !(G.claude && G.claude.hot); k++) await new Promise((r) => setTimeout(r, 200));
  const hot = G.claude && G.claude.hot;
  if (!hot || !hot.ready || !hot.snapshot) return;
  const fields = () => [...els.main.querySelectorAll('input, textarea')].filter((e) => !/checkbox|radio|file/.test(e.type) && !e.matches('.ed-ta, .term-input'));
  hot.ready((d) => {
    const l = fields();
    if (!d || !d.typed || d.at !== location.hash || d.typed.length !== l.length) return;
    l.forEach((e, i) => { if (d.typed[i] && !e.value) { e.value = d.typed[i]; e.dispatchEvent(new Event('input', { bubbles: true })); } });
  });
  hot.snapshot(() => { S.flush(); return { at: location.hash, typed: fields().map((e) => e.value) }; });
}

function start() {
  S.load();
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
  keepTyped();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

})(typeof globalThis !== 'undefined' ? globalThis : this);
