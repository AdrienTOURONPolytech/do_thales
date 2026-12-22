/* Révisions Prog Système : l'application (navigation, vues, barre de progression). */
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

/* mode papier progressif : les exercices de programmation passent « sur papier » à partir du chapitre 6,
   et pour les notions déjà maîtrisées à 50 % ; réglable (toujours / jamais), et par exercice */
function paperFor(ex, ch) {
  if (!['code', 'bug'].includes(ex.type)) return false;
  const mode = S.state.settings.paper || 'auto';
  if (mode === 'never') return false;
  const e = S.state.ex[ex.id];
  if (e && e.paperOff) return false;
  if (mode === 'always' || ex.paper) return true;
  if (ch && ch.num >= 6) return true;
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
  const side = els.side;
  UI.clear(side);
  side.appendChild(h('div.side-t', 'Parcours'));
  for (const ch of Content.chapters) {
    const gr = (G.CONTENT_GROUPS || []).find((x) => x.from === ch.num);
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
const TYPE_LABEL = { lesson: 'leçon', qcm: 'quiz', predict: 'prédire', lines: 'ligne à ligne', code: 'programme', bug: 'bug', shell: 'terminal', gantt: 'ordonnancement' };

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
    h('h1', 'Révisions de Prog Système'),
    h('p.lead', 'Un parcours guidé pour réviser l\'examen de programmation système (sur papier) : processus, fork, signaux, tubes, mémoire partagée, sémaphores et threads, en suivant d\'abord tout le TD et son corrigé, puis le reste du cours. Pas de par cœur : on apprend en manipulant. Le code tourne directement ici, sur un petit Linux simulé : ps, kill, pstree, plusieurs terminaux, et chaque processus visible pas à pas.'),
    h('div.home-cards',
      h('div.card.card-main',
        h('div.card-t', started ? 'Reprendre' : 'Commencer'),
        nx ? h('p', `Chapitre ${nx.ch.num} — ${nx.ch.title}`, h('br'), h('strong', nx.x.title)) : h('p', 'Tout le contenu disponible est terminé. Les révisions t\'attendent !'),
        nx ? h('a.btn.btn-primary', { href: '#e-' + nx.x.id }, UI.icon('play'), started ? 'Continuer' : 'C\'est parti') : h('a.btn.btn-primary', { href: '#revisions' }, 'Réviser')),
      h('div.card',
        h('div.card-t', 'Maîtrise'),
        h('div.big', UI.pct(g)),
        h('div.st-bar.big-bar', h('div.st-fill', { style: { width: Math.max(1, g * 100) + '%' } })),
        h('p.muted', 'Calculée sur tout le programme de l\'examen : réussite, nombre d\'exercices différents réussis, et oubli (une notion non revue depuis longtemps perd des points).')),
      h('div.card',
        h('div.card-t', 'Le TD, question par question'),
        h('div.big', `${UI.tdProgress().ok} / ${UI.tdProgress().n}`),
        h('p.muted', 'Toutes les questions du TD, avec l\'exercice qui y répond. C\'est presque sûr que le contrôle porte dessus.'),
        h('a.btn', { href: '#td' }, UI.icon('list'), 'Voir le TD')),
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
        h('p.muted', 'Les prototypes, les en-têtes et les valeurs de retour de toutes les fonctions du cours. Il est aussi à côté de chaque exercice.'),
        h('a.btn', { href: '#memo' }, UI.icon('book'), 'Ouvrir l\'aide-mémoire')),
      h('div.card.card-wide',
        h('div.card-t', 'Comment ça marche'),
        h('ul.plain',
          h('li', 'Chaque chapitre suit le cours et les TD, et les solutions sont écrites comme dans le corrigé du prof.'),
          h('li', 'Les chapitres s\'ouvrent au fur et à mesure (60 % du précédent).'),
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
  page.appendChild(h('div.crumb', h('a', { href: '#parcours' }, 'Parcours'), ' / ', `Chapitre ${ch.num}`));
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
  const nextCh = Content.chapters[Content.chapters.indexOf(ch) + 1];
  const goNext = () => {
    if (next) location.hash = '#e-' + next.id;
    else if (nextCh && unlocked(nextCh) && nextCh.items.length) location.hash = '#c-' + nextCh.id;
    else location.hash = '#c-' + ch.id;
  };
  const wide = ['code', 'bug', 'shell', 'gantt'].includes(ex.type);
  const page = h('div.page' + (wide ? '.page-wide' : ''));
  page.appendChild(h('div.crumb', h('a', { href: '#c-' + ch.id }, `Chapitre ${ch.num} — ${ch.title}`), ` / ${idx + 1} sur ${ch.items.length}`));
  page.appendChild(h('div.ex-head', h('h1', ex.title), h('span.badge', TYPE_LABEL[ex.type] || ex.type), ['code', 'bug', 'lines'].includes(ex.type) ? UI.Memo.chip() : ''));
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
    list.appendChild(h('a.ch-item', { href: '#memo' }, h('span.ch-n', UI.icon('book')), h('span.ch-title', 'Aide-mémoire : toutes les fonctions (prototype, en-tête, retour)'), h('span.side-type', 'fonctions')));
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
const sandbox = { one: null, two: null };
/* ouvre un code (d'une leçon, d'un exercice « prédire ») dans le bac à sable ; un objet {fichier: code} ouvre deux programmes */
UI.openSandbox = function (code) {
  if (typeof code === 'object') { S.state.sandbox2 = Object.assign({}, code); S.state.sandboxTwo = true; sandbox.two = null; } else { S.state.sandbox = code; S.state.sandboxTwo = false; if (sandbox.one) sandbox.one.code = code; }
  S.changed();
  location.hash = '#bac-a-sable';
};
let sbTimer = null;
const sbSave = () => { clearTimeout(sbTimer); sbTimer = setTimeout(() => S.changed(), 1500); };
function sandboxPage() {
  const main = els.main;
  const page = h('div.page.page-wide');
  page.appendChild(h('h1', 'Bac à sable'));
  page.appendChild(h('p.lead', 'Écris n\'importe quel programme, lance-le, ouvre d\'autres terminaux avec « + », regarde les processus avec ps ou pstree -p, envoie des signaux avec kill. Tape help dans le terminal pour la liste des commandes.'));
  const two = !!S.state.sandboxTwo;
  const pick = (v) => { S.state.sandboxTwo = v; S.changed(); UI.route(); };
  page.appendChild(h('div.row', h('button.btn.btn-small' + (two ? '' : '.on'), { 'aria-pressed': !two, onclick: () => pick(false) }, 'Un programme'), h('button.btn.btn-small' + (two ? '.on' : ''), { 'aria-pressed': two, onclick: () => pick(true) }, 'Deux programmes (alice.c et bob.c)')));
  if (two && !sandbox.two) {
    const f = S.state.sandbox2 || (S.state.sandbox2 = Object.assign({}, SB2)), names = Object.keys(f);
    sandbox.two = new UI.Workspace({ file: names[0], files: names, code: f[names[0]], extraFiles: f, showSteps: false, terms: names.map((n) => n[0].toUpperCase() + n.slice(1).replace(/\.c$/, '')), onChange: (v, n) => { S.state.sandbox2[n] = v; sbSave(); } });
  }
  if (!two && !sandbox.one) sandbox.one = new UI.Workspace({ file: 'main.c', code: S.state.sandbox || SB1, onChange: (v) => { S.state.sandbox = v; sbSave(); } });
  const ws = two ? sandbox.two : sandbox.one;
  page.appendChild(ws.el);
  if (two) page.appendChild(h('p.muted', 'Clique sur un fichier puis sur « Exécuter » : alice.c se lance dans le terminal « Alice », bob.c dans le terminal « Bob ». Lance les deux pour qu\'ils communiquent.'));
  main.appendChild(page);
  ws.world.start();
}

function progressPage() {
  const main = els.main;
  const page = h('div.page');
  const g = S.global();
  page.appendChild(h('h1', 'Progression'));
  page.appendChild(h('div.card', h('div.card-t', 'Maîtrise globale'), h('div.big', UI.pct(g)), h('div.st-bar.big-bar', h('div.st-fill', { style: { width: Math.max(1, g * 100) + '%' } })),
    h('p.muted', 'Pour chaque notion : maîtrise = réussite × couverture × (0,6 + 0,4 × mémorisation). La réussite favorise tes derniers essais ; la couverture compte les exercices différents réussis ; la mémorisation baisse avec le temps et remonte quand tu révises. La maîtrise globale est la moyenne des notions, pondérée par leur importance à l\'examen.')));
  let lastCh = null;
  const tbl = h('div.skills');
  for (const sk of Content.skills) {
    const ch = Content.ch(sk.ch);
    if (sk.ch !== lastCh) { lastCh = sk.ch; tbl.appendChild(h('div.sk-ch', ch ? `Chapitre ${ch.num} — ${ch.title}` : '')); }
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
    [['auto', 'Progressif (conseillé) : à partir du chapitre 6, et pour les notions que tu maîtrises'], ['always', 'Toujours'], ['never', 'Jamais']].map(([v, t]) => h('option', { value: v, selected: (S.state.settings.paper || 'auto') === v }, t)));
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
