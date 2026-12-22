/* Révisions Prog Système : l'aide-mémoire des fonctions (page, encart dans les exercices et les examens)
   et la page « Le TD », qui relie chaque question du prof aux exercices du site. */
(function (G) {
'use strict';
const UI = G.UI;
const h = UI.h;
const MEMO = () => G.CONTENT_MEMO || [];
const inline = (t) => UI.md(t).replace(/^<p>|<\/p>\n?$/g, '');

function table(m) {
  const box = h('div.memo-t', { id: 'memo-' + m.id });
  box.appendChild(h('h3', m.title));
  if (m.inc) box.appendChild(h('div.memo-inc', m.inc.map((x) => h('code', `#include <${x}>`))));
  for (const r of m.rows) box.appendChild(h('div.memo-row', h('code.memo-p', { html: UI.highlightC(r[0]) }), h('div.memo-d', { html: inline(r[1]) })));
  if (m.note) box.appendChild(h('div.md', { html: UI.md(m.note) }));
  return box;
}
// thèmes utiles à un exercice : ceux des chapitres de ses notions (et les précédents dans la même famille)
function themes(skills) {
  const ch = new Set((skills || []).map((s) => s.split('.')[0]));
  const l = MEMO().filter((m) => (m.for || [m.id]).some((c) => ch.has(c)));
  return l.length ? l : MEMO().slice(0, 2);
}
// encart repliable ; le contenu n'est construit qu'à l'ouverture
UI.memoBox = function (skills, label) {
  const l = skills ? themes(skills) : MEMO();
  if (!l.length) return '';
  const inside = h('div.memo-in');
  const d = h('details.memo', h('summary', label || 'Aide-mémoire des fonctions'), inside);
  d.addEventListener('toggle', () => { if (d.open && !inside.firstChild) for (const m of l) inside.appendChild(table(m)); });
  return d;
};
UI.memoPage = function (main) {
  const page = h('div.page');
  page.appendChild(h('div.crumb', h('a', { href: '#fiches' }, 'Fiches'), ' / Aide-mémoire'));
  page.appendChild(h('h1', 'Aide-mémoire des fonctions'));
  page.appendChild(h('p.lead', 'Prototypes, en-têtes et valeurs de retour. Le prof l\'a dit : pas de par cœur, il faut savoir manipuler. Sers-t\'en librement pendant les exercices (il est aussi à gauche de chaque programme à écrire) ; à force, tu n\'en auras plus besoin.'));
  page.appendChild(h('div.memo-nav', MEMO().map((m) => h('button.btn.btn-small', { onclick: () => { const t = document.getElementById('memo-' + m.id); if (t) t.scrollIntoView({ behavior: 'smooth' }); } }, m.title))));
  for (const m of MEMO()) page.appendChild(table(m));
  main.appendChild(page);
};

/* ---------- Le TD, question par question ---------- */
UI.tdProgress = function () {
  let n = 0, ok = 0;
  for (const p of G.CONTENT_TD || []) for (const q of p.qs) { n++; if (q.ex.every((id) => UI.Store.exStatus(id) === 'done')) ok++; }
  return { n, ok };
};
UI.tdPage = function (main) {
  const C = UI.Content, all = new Map();
  for (const c of C.chapters) for (const x of c.items) all.set(x.id, [c, x]);
  const page = h('div.page');
  const pr = UI.tdProgress();
  page.appendChild(h('h1', 'Le TD, question par question'));
  page.appendChild(h('p.lead', 'Toutes les questions des deux parties du TD, dans l\'ordre du sujet, avec l\'exercice du site qui y répond. C\'est presque sûr que le contrôle porte sur tout le TD : l\'objectif est d\'avoir tout en vert, sans regarder les indices.'));
  page.appendChild(h('div.card', h('div.big', `${pr.ok} / ${pr.n}`), h('div.st-bar.big-bar', h('div.st-fill', { style: { width: Math.max(1, 100 * pr.ok / Math.max(1, pr.n)) + '%' } })), h('p.muted', 'questions du TD réussies')));
  if (C.chapters.some((c) => !UI.unlocked(c))) {
    page.appendChild(h('div.card', h('p.muted', 'Les exercices avec un cadenas sont dans des chapitres pas encore ouverts : ils s\'ouvrent au fil du parcours. Tu veux aller directement au TD ?'),
      h('button.btn', { onclick: () => { UI.Store.state.settings.allOpen = true; UI.Store.changed(); UI.route(); } }, UI.icon('unlock'), 'Ouvrir tous les chapitres')));
  }
  for (const p of G.CONTENT_TD || []) {
    page.appendChild(h('h2', p.title));
    p.qs.forEach((q, i) => {
      const row = h('div.td-q', h('span.td-n', String(i + 1)));
      const body = h('div', h('div.md', { html: UI.md(q.t) }));
      const links = h('div.td-l');
      for (const id of q.ex) {
        const e = all.get(id);
        if (!e) { links.appendChild(h('span.muted', id)); continue; }
        const open = UI.unlocked(e[0]);
        links.appendChild(h('a.td-ex' + (open ? '' : '.locked'), { href: '#e-' + id, title: open ? '' : `Chapitre ${e[0].num} pas encore ouvert : passe le test de saut, ou ouvre tous les chapitres dans les réglages` }, h('span.side-st.st-' + (UI.Store.exStatus(id) || 'none')), `${e[0].num}. ${e[1].title}`, open ? '' : UI.icon('lock')));
      }
      body.appendChild(links);
      row.appendChild(body);
      page.appendChild(row);
    });
  }
  main.appendChild(page);
};

})(typeof globalThis !== 'undefined' ? globalThis : this);
