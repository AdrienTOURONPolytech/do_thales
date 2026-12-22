/* Révisions Systèmes : l'aide-mémoire (conversions, RISC-V, fonctions du cours ; page, et panneau à côté des exercices et des examens)
   et la page « Le TD », qui relie chaque question du prof aux exercices du site. */
(function (G) {
'use strict';
const UI = G.UI;
const h = UI.h;
const MEMO = () => G.CONTENT_MEMO || [];
const inline = (t) => UI.md(t).replace(/^<p>|<\/p>\n?$/g, '');

function table(m, bare) {
  const box = h('div.memo-t', bare ? null : { id: 'memo-' + m.id });
  if (!bare) box.appendChild(h('h3', m.title));
  if (m.inc) box.appendChild(h('div.memo-inc', m.inc.map((x) => h('code', `#include <${x}>`))));
  for (const r of m.rows) box.appendChild(h('div.memo-row', h('code.memo-p', { html: UI.highlight(r[0], m.lang) }), h('div.memo-d', { html: inline(r[1]) })));
  if (m.note) box.appendChild(h('div.md', { html: UI.md(m.note) }));
  return box;
}
// thèmes utiles à un exercice : ceux des chapitres de ses notions (et les précédents dans la même famille)
function themes(skills) {
  const ch = new Set((skills || []).map((s) => s.split('.')[0]));
  // le thème du chapitre lui-même d'abord
  const l = MEMO().filter((m) => (m.for || [m.id]).some((c) => ch.has(c))).sort((a, b) => ch.has(b.id) - ch.has(a.id));
  return l.length ? l : MEMO().slice(0, 2);
}

/* ---------- l'aide-mémoire à côté de l'exercice, sans quitter la page ----------
   Une bulle en bas à droite l'ouvre : en colonne à droite sur ordinateur (la page se resserre, le code reste modifiable),
   en fenêtre que l'on déplace si on le détache, en volet du bas sur téléphone. Il reste ouvert d'un exercice à l'autre,
   et les fonctions utiles à l'exercice viennent en premier. */
let els = null, visible = false;
const settings = () => UI.Store.state.settings || (UI.Store.state.settings = {});
const mobile = () => window.innerWidth <= 800;
const floating = () => settings().memoMode === 'float' && !mobile();
const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// les thèmes de l'exercice, ouverts, puis tous les autres, repliés
function fill(skills) {
  const key = (skills || []).join();
  if (els.key === key) return;
  els.key = key;
  UI.clear(els.list);
  const first = key ? themes(skills) : [];
  els.groups = first.concat(MEMO().filter((m) => !first.includes(m))).map((m) => {
    const t = table(m, true), open = first.includes(m);
    const d = h('details.mp-g', open ? { open: true } : null, h('summary', m.title), t);
    els.list.appendChild(d);
    return { d, t, open };
  });
  els.search.value = '';
  filter();
  els.body.scrollTop = 0;
}
function filter() {
  const q = plain(els.search.value.trim());
  let n = 0;
  for (const g of els.groups) {
    let k = 0;
    for (const r of g.t.querySelectorAll('.memo-row, :scope > .md')) { r.hidden = !!q && !plain(r.textContent).includes(q); if (!r.hidden) k++; }
    g.d.hidden = !k;
    g.d.open = q ? k > 0 : g.open;
    n += k;
  }
  els.none.hidden = n > 0;
}
function place() {
  const p = settings().memoPos, w = els.panel, fl = settings().memoMode === 'float';
  w.classList.toggle('float', fl);
  els.mode.textContent = fl ? 'Ancrer à droite' : 'Détacher';
  els.mode.title = fl ? 'Le remettre en colonne à droite de la page' : 'En faire une fenêtre que l\'on déplace par son titre';
  document.querySelector('.app').classList.toggle('mp-on', !w.hidden && !floating());
  if (!p || !floating() || w.hidden) { w.style.left = w.style.top = ''; w.classList.remove('moved'); return; }
  // reste visible même si la fenêtre du navigateur a rétréci
  w.style.left = Math.max(0, Math.min(p.x, window.innerWidth - w.offsetWidth)) + 'px';
  w.style.top = Math.max(0, Math.min(p.y, window.innerHeight - 26 - w.offsetHeight)) + 'px';
  w.classList.add('moved');
}
function drag(e) {
  if (e.button !== 0 || e.target.closest('button') || !floating()) return;
  const w = els.panel, r = w.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
  e.preventDefault();
  const move = (ev) => { settings().memoPos = { x: ev.clientX - dx, y: ev.clientY - dy }; place(); };
  const up = () => {
    document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up);
    w.classList.remove('dragging'); settings().memoPos = { x: parseInt(w.style.left, 10) || 0, y: parseInt(w.style.top, 10) || 0 }; UI.Store.changed();
  };
  w.classList.add('dragging');
  document.addEventListener('pointermove', move); document.addEventListener('pointerup', up);
}
function sync() {
  const on = !!settings().memoOpen && visible;
  els.panel.hidden = !on;
  els.bubble.hidden = on || !visible;
  place();
}
function open(on) {
  if (!els) return;
  settings().memoOpen = on;
  UI.Store.changed();
  sync();
  if (!on) els.bubble.focus(); else if (!mobile()) els.search.focus({ preventScroll: true });
}
function mount() {
  if (els) return;
  const search = h('input.mp-search', { type: 'search', placeholder: 'Chercher : waitpid, zombie, exposant, ecall…', 'aria-label': 'Chercher dans l\'aide-mémoire', spellcheck: 'false', autocomplete: 'off', oninput: filter });
  const list = h('div'), none = h('p.muted', { hidden: true }, 'Rien trouvé dans l\'aide-mémoire. Essaie un autre mot, ou regarde les fiches.');
  const mode = h('button.mp-mode', { type: 'button', onclick: () => { settings().memoMode = settings().memoMode === 'float' ? 'dock' : 'float'; UI.Store.changed(); place(); } });
  const body = h('div.mp-body', search, none, list);
  const panel = h('section.mp-panel', { hidden: true, 'aria-label': 'Aide-mémoire', onkeydown: (e) => { if (e.key === 'Escape') { e.stopPropagation(); open(false); } } },
    h('div.mp-head', { onpointerdown: drag }, h('span.mp-title', 'Aide-mémoire'), mode,
      h('button.mp-x', { type: 'button', title: 'Fermer (Échap)', 'aria-label': 'Fermer l\'aide-mémoire', onclick: () => open(false) }, '×')), body);
  const bubble = h('button.mp-bubble', { type: 'button', hidden: true, title: 'Prototypes, tables et rappels, sans quitter la page', 'aria-label': 'Ouvrir l\'aide-mémoire', onclick: () => open(true) }, h('span.mp-b-ic', UI.icon('book')), h('span.mp-b-l', 'Aide-mémoire'));
  document.body.appendChild(panel);
  document.body.appendChild(bubble);
  els = { panel, bubble, search, list, none, mode, body, groups: [], key: null };
  window.addEventListener('resize', place);
}
// appelé à chaque changement de page : on le montre partout où l'on fait des exercices, sauf à l'oral (ce serait la réponse)
function context(route) {
  if (!els) return;
  visible = route.view === 'c' ? !!route.b : ['examen', 'saut', 'bac-a-sable', 'fiches'].includes(route.view);
  if (visible) { const ex = route.view === 'c' && UI.Content.item(route.a, route.b); fill(ex ? ex.skills : []); }
  sync();
}
const chip = (label) => h('button.mp-chip', { type: 'button', title: 'Prototypes, tables et rappels, sans quitter la page', onclick: () => open(true) }, UI.icon('book'), label || 'Aide-mémoire');
UI.Memo = { mount, context, open, chip };

UI.memoPage = function (main) {
  const page = h('div.page');
  page.appendChild(h('div.crumb', h('a', { href: '#fiches' }, 'Fiches'), ' / Aide-mémoire'));
  page.appendChild(h('h1', 'Aide-mémoire'));
  page.appendChild(h('p.lead', 'Tables de conversion, format IEEE 754, sections, RISC-V, puis les prototypes, en-têtes et valeurs de retour des fonctions de Prog. Le prof l\'a dit : pas de par cœur, il faut savoir manipuler. Sers-t\'en librement pendant les exercices (il s\'ouvre aussi à côté de chaque exercice, avec le bouton en bas à droite) ; à force, tu n\'en auras plus besoin.'));
  page.appendChild(h('div.memo-nav', MEMO().map((m) => h('button.btn.btn-small', { onclick: () => { const t = document.getElementById('memo-' + m.id); if (t) t.scrollIntoView({ behavior: 'smooth' }); } }, m.title))));
  for (const m of MEMO()) page.appendChild(table(m));
  main.appendChild(page);
};

/* ---------- Les TD, question par question ---------- */
UI.tdProgress = function (part) {
  let n = 0, ok = 0;
  for (const p of G.CONTENT_TD || []) if (!part || p.part === part) for (const q of p.qs) { n++; if (q.ex.every((id) => UI.Store.exStatus(id) === 'done')) ok++; }
  return { n, ok };
};
UI.tdPage = function (main) {
  const C = UI.Content, all = new Map();
  for (const c of C.chapters) for (const x of c.items) all.set(x.id, [c, x]);
  const page = h('div.page');
  const pr = UI.tdProgress();
  page.appendChild(h('h1', 'Les TD, question par question'));
  page.appendChild(h('p.lead', 'Toutes les questions des deux TD, dans l\'ordre des sujets, avec l\'exercice du site qui y répond. C\'est presque sûr que le contrôle porte sur tout : l\'objectif est d\'avoir tout en vert, sans regarder les indices.'));
  page.appendChild(h('div.card', h('div.big', `${pr.ok} / ${pr.n}`), h('div.st-bar.big-bar', h('div.st-fill', { style: { width: Math.max(1, 100 * pr.ok / Math.max(1, pr.n)) + '%' } })), h('p.muted', C.parts.map((p) => { const x = UI.tdProgress(p.id); return `${p.title} : ${x.ok} / ${x.n}`; }).join(' · '))));
  if (C.chapters.some((c) => !UI.unlocked(c))) {
    page.appendChild(h('div.card', h('p.muted', 'Les exercices avec un cadenas sont dans des chapitres pas encore ouverts : ils s\'ouvrent au fil du parcours. Tu veux aller directement au TD ?'),
      h('button.btn', { onclick: () => { UI.Store.state.settings.allOpen = true; UI.Store.changed(); UI.route(); } }, UI.icon('unlock'), 'Ouvrir tous les chapitres')));
  }
  let part = null;
  for (const p of G.CONTENT_TD || []) {
    if (p.part !== part) { part = p.part; page.appendChild(h('h2.td-part', 'TD ' + { intro: 'd\'Introduction Système', prog: 'de Programmation Système' }[part])); }
    page.appendChild(h('h3', p.title));
    if (p.note) page.appendChild(h('div.md.muted', { html: UI.md(p.note) }));
    p.qs.forEach((q, i) => {
      const row = h('div.td-q', h('span.td-n', String(i + 1)));
      const body = h('div', h('div.md', { html: UI.md(q.t) }));
      const links = h('div.td-l');
      for (const id of q.ex) {
        const e = all.get(id);
        if (!e) { links.appendChild(h('span.muted', id)); continue; }
        const open = UI.unlocked(e[0]);
        links.appendChild(h('a.td-ex' + (open ? '' : '.locked'), { href: '#e-' + id, title: open ? '' : `${UI.chName(e[0])} pas encore ouvert : passe le test de saut, ou ouvre tous les chapitres dans les réglages` }, h('span.side-st.st-' + (UI.Store.exStatus(id) || 'none')), `${UI.chName(e[0])} · ${e[1].title}`, open ? '' : UI.icon('lock')));
      }
      body.appendChild(links);
      row.appendChild(body);
      page.appendChild(row);
    });
  }
  main.appendChild(page);
};

})(typeof globalThis !== 'undefined' ? globalThis : this);
