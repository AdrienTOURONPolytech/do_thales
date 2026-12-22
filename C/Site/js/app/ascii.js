/* Révisions C : la table ASCII, toujours à portée de main comme à l'examen.
   Une bulle en bas à droite ouvre la table sans quitter l'exercice : sur ordinateur en colonne à droite
   (la page se resserre, le code reste visible), ou détachée en fenêtre que l'on déplace par son titre ;
   sur téléphone en volet du bas. Elle reste ouverte d'une page à l'autre.
   La bulle est mise en avant sur les exercices qui manipulent des caractères comme des nombres. */
(function (G) {
'use strict';
const UI = G.UI;
const h = UI.h;
const S = UI.Store;

const CTRL = ['NUL', 'SOH', 'STX', 'ETX', 'EOT', 'ENQ', 'ACK', 'BEL', 'BS', 'TAB', 'LF', 'VT', 'FF', 'CR', 'SO', 'SI',
  'DLE', 'DC1', 'DC2', 'DC3', 'DC4', 'NAK', 'SYN', 'ETB', 'CAN', 'EM', 'SUB', 'ESC', 'FS', 'GS', 'RS', 'US'];
const ESCS = { 0: '\\0', 7: '\\a', 8: '\\b', 9: '\\t', 10: '\\n', 11: '\\v', 12: '\\f', 13: '\\r' };
const NAMES = { 0: 'caractère nul, fin de chaîne', 7: 'sonnerie', 8: 'retour arrière', 9: 'tabulation', 10: 'retour à la ligne', 11: 'tabulation verticale',
  12: 'saut de page', 13: 'retour chariot', 27: 'échappement', 32: 'espace', 127: 'suppression' };

const hex = (c) => '0x' + c.toString(16).toUpperCase().padStart(2, '0');
const oct = (c) => (c ? '0' + c.toString(8) : '0');
// ce qu'on écrit dans la colonne « caractère » (au plus 3 signes)
function glyph(c) {
  if (ESCS[c]) return ESCS[c];
  if (c < 32) return CTRL[c];
  if (c === 32) return '␣';
  if (c === 127) return 'DEL';
  return String.fromCharCode(c);
}
// le caractère tel qu'on l'écrit en C
function literal(c) {
  if (ESCS[c]) return `'${ESCS[c]}'`;
  if (c === 39) return '\'\\\'\'';
  if (c === 92) return '\'\\\\\'';
  if (c < 32 || c === 127) return null;
  return `'${String.fromCharCode(c)}'`;
}
function kind(c) {
  if (c >= 48 && c <= 57) return 'dig';
  if (c >= 65 && c <= 90) return 'up';
  if (c >= 97 && c <= 122) return 'low';
  if (c < 32 || c === 127) return 'ctl';
  return '';
}

/* ---------- quels exercices en ont besoin ---------- */
const NEED_RE = /ASCII|'[a-zA-Z0-9]'\s*[-+]\s*\w|\w\s*[-+]\s*'[a-zA-Z0-9]'|\b(?:toupper|tolower|isdigit|isalpha|isupper|islower)\b/;
const needCache = new Map();
function needs(x) {
  if (!x) return false;
  if (x.ascii != null) return !!x.ascii;
  const key = x.id || x;
  if (needCache.has(key)) return needCache.get(key);
  let r = (x.skills || []).includes('str.char');
  if (!r) {
    try { r = NEED_RE.test(JSON.stringify(x, (k, v) => (typeof v === 'function' || k === 'ch' ? undefined : v))); } catch (e) { r = false; }
  }
  needCache.set(key, r);
  return r;
}
function needsRoute(route) {
  const C = UI.Content;
  if (!route || !C) return false;
  if (route.view === 'c' && route.b) return needs(C.item(route.a, route.b));
  if (route.view === 'examen') {
    const e = (G.CONTENT_EXAMS || []).find((x) => x.id === route.a);
    return !!e && e.parts.some((p) => p.questions.some(needs));
  }
  if (route.view === 'saut') { const ch = C.ch(route.a); return !!ch && ch.items.some((x) => x.type !== 'lesson' && needs(x)); }
  return false;
}

/* ---------- interface ---------- */
let els = null;
let sel = null;

function settings() { S.state.settings = S.state.settings || {}; return S.state.settings; }
function save() { S.changed(); }

function buildTable() {
  const grid = h('div.ascii-grid');
  for (let g = 0; g < 4; g++) {
    const tb = h('table.ascii-t', h('thead', h('tr', h('th', 'Déc'), h('th', 'Hex'), h('th', 'Car'))));
    const body = h('tbody');
    for (let c = g * 32; c < g * 32 + 32; c++) {
      const tip = [`${c} = ${hex(c)} = ${oct(c)} en octal`, literal(c), NAMES[c] || (c < 32 ? CTRL[c] : '')].filter(Boolean).join(' · ');
      const row = h('tr.ascii-r' + (kind(c) ? '.a-' + kind(c) : ''), { title: tip, 'data-c': String(c), onclick: () => select(c, false) },
        h('td.ascii-d', String(c)), h('td.ascii-h', c.toString(16).toUpperCase().padStart(2, '0')), h('td.ascii-c', glyph(c)));
      body.appendChild(row);
    }
    tb.appendChild(body);
    grid.appendChild(tb);
  }
  return grid;
}

/* ce que l'on tape dans la recherche : A, 'A', 65, 0x41, \n, '\n' */
function parse(s) {
  s = s.replace(/^\s+|\s+$/g, '');
  if (!s) return null;
  if (s.length === 1) return s.charCodeAt(0) < 128 ? s.charCodeAt(0) : -1;
  const lit = /^'(.|\\.)'$/.exec(s);
  if (lit) return parse(lit[1]);
  if (/^\\[0abtnvfr]$/.test(s)) return +Object.keys(ESCS).find((k) => ESCS[k] === s);
  if (s === '\\\\') return 92;
  if (s === '\\\'') return 39;
  if (/^0[xX][0-9a-fA-F]+$/.test(s)) { const v = parseInt(s.slice(2), 16); return v < 128 ? v : -1; }
  if (/^\d+$/.test(s)) { const v = parseInt(s, 10); return v < 128 ? v : -1; }
  if (/^espace$/i.test(s)) return 32;
  const name = CTRL.indexOf(s.toUpperCase());
  if (name >= 0) return name;
  if (s.toUpperCase() === 'DEL') return 127;
  return -1;
}

function describe(c) {
  const lit = literal(c);
  const parts = [h('strong', lit || glyph(c)), ` = ${c} en décimal = ${hex(c)} en hexadécimal = ${oct(c)} en octal`];
  const k = kind(c);
  let tip = '';
  if (k === 'up') tip = `minuscule : '${String.fromCharCode(c + 32)}' = ${c + 32} (on ajoute 32). Rang dans l'alphabet : ${lit} - 'A' = ${c - 65}.`;
  else if (k === 'low') tip = `majuscule : '${String.fromCharCode(c - 32)}' = ${c - 32} (on enlève 32). Rang dans l'alphabet : ${lit} - 'a' = ${c - 97}.`;
  else if (k === 'dig') tip = `valeur du chiffre : ${lit} - '0' = ${c - 48}.`;
  else if (NAMES[c]) tip = NAMES[c] + '.';
  else if (c < 32) tip = `caractère de contrôle ${CTRL[c]}, il ne s'affiche pas.`;
  return h('div', h('div', parts), tip ? h('div.muted', tip) : '');
}

function select(c, scroll, digit) {
  sel = c;
  for (const r of els.table.querySelectorAll('.ascii-r.sel')) r.classList.remove('sel');
  UI.clear(els.out);
  if (c == null) { els.out.appendChild(h('div.muted', 'Clique sur une ligne, ou tape un caractère ou un code ci-dessus.')); return; }
  if (c < 0) { els.out.appendChild(h('div.muted', 'Pas dans la table ASCII (codes 0 à 127). Tape un caractère, un nombre (65), un code hexadécimal (0x41) ou une séquence comme \\n.')); return; }
  const row = els.table.querySelector(`.ascii-r[data-c="${c}"]`);
  if (row) { row.classList.add('sel'); if (scroll) row.scrollIntoView({ block: 'nearest' }); }
  els.out.appendChild(describe(c));
  // « 6 » tout seul : le caractère '6', mais on a peut-être voulu le code 6
  if (digit != null) els.out.appendChild(h('div.muted', `Le code ${digit} (le nombre, pas le caractère) : ${CTRL[digit]}, ${NAMES[digit] || 'caractère de contrôle'}.`));
}

const mobile = () => window.innerWidth <= 800;
const floating = () => settings().asciiMode === 'float' && !mobile();

function place() {
  const p = settings().asciiPos;
  const w = els.panel;
  w.classList.toggle('float', settings().asciiMode === 'float');
  els.mode.textContent = settings().asciiMode === 'float' ? 'Ancrer à droite' : 'Détacher';
  els.mode.title = settings().asciiMode === 'float' ? 'Remettre la table en colonne à droite de la page' : 'En faire une fenêtre que l\'on déplace par son titre';
  const app = document.querySelector('.app');
  if (app) app.classList.toggle('ascii-on', !w.hidden && !floating());
  if (!p || !floating()) { w.style.left = ''; w.style.top = ''; w.classList.remove('moved'); return; }
  // reste visible même si la fenêtre du navigateur a rétréci
  const x = Math.max(0, Math.min(p.x, window.innerWidth - w.offsetWidth));
  const y = Math.max(0, Math.min(p.y, maxY()));
  w.style.left = x + 'px';
  w.style.top = y + 'px';
  w.classList.add('moved');
}

// la fenêtre détachée reste entière au-dessus de la barre d'état (26 px)
function maxY() { return Math.max(0, window.innerHeight - 26 - els.panel.offsetHeight); }

function drag(e) {
  if (e.button !== 0 || e.target.closest('button') || !floating()) return;
  const w = els.panel;
  const r = w.getBoundingClientRect();
  const dx = e.clientX - r.left, dy = e.clientY - r.top;
  e.preventDefault();
  w.classList.add('moved', 'dragging');
  const move = (ev) => {
    const x = Math.max(0, Math.min(ev.clientX - dx, window.innerWidth - w.offsetWidth));
    const y = Math.max(0, Math.min(ev.clientY - dy, maxY()));
    w.style.left = x + 'px';
    w.style.top = y + 'px';
  };
  const up = () => {
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerup', up);
    w.classList.remove('dragging');
    settings().asciiPos = { x: parseInt(w.style.left, 10) || 0, y: parseInt(w.style.top, 10) || 0 };
    save();
  };
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', up);
}

function open(on, focus) {
  if (!els) return;
  els.panel.hidden = !on;
  els.bubble.hidden = on || !visible;
  els.bubble.setAttribute('aria-expanded', on ? 'true' : 'false');
  if (!!settings().asciiOpen !== on) { settings().asciiOpen = on; save(); }
  place();
  if (on) { if (focus) els.search.focus({ preventScroll: true }); } else if (focus && !els.bubble.hidden) els.bubble.focus();
}

function mount() {
  if (els) return;
  const search = h('input.ascii-search', { type: 'text', placeholder: 'Chercher : A, 65, 0x41, \\n…', 'aria-label': 'Chercher un caractère ou un code', spellcheck: 'false', autocomplete: 'off',
    oninput: () => { const v = search.value.trim(); select(parse(search.value), true, /^\d$/.test(v) ? +v : null); } });
  const out = h('div.ascii-out', { 'aria-live': 'polite' });
  const table = buildTable();
  const head = h('div.ascii-head', { onpointerdown: drag },
    h('span.ascii-title', 'Table ASCII'),
    h('button.ascii-mode', { type: 'button', onclick: () => { settings().asciiMode = settings().asciiMode === 'float' ? 'dock' : 'float'; save(); place(); } }, 'Détacher'),
    h('button.ascii-x', { type: 'button', title: 'Fermer (Échap)', 'aria-label': 'Fermer la table ASCII', onclick: () => open(false, true) }, '×'));
  const memo = h('div.ascii-memo',
    h('span', h('code', '\'0\''), ' = 48'), h('span', h('code', '\'A\''), ' = 65'), h('span', h('code', '\'a\''), ' = 97'),
    h('span', h('code', '\' \''), ' = 32'), h('span', h('code', '\'\\n\''), ' = 10'), h('span', h('code', '\'\\0\''), ' = 0'),
    h('span.ascii-rule', 'minuscule = majuscule + 32 · chiffre : ', h('code', 'c - \'0\'')));
  const panel = h('section.ascii-panel', { hidden: true, role: 'dialog', 'aria-label': 'Table ASCII',
    onkeydown: (e) => { if (e.key === 'Escape') { e.stopPropagation(); open(false, true); } } },
    head, h('div.ascii-body', search, out, memo, table,
      h('div.ascii-leg', h('span.a-dig', 'chiffres'), h('span.a-up', 'majuscules'), h('span.a-low', 'minuscules'), h('span.a-ctl', 'contrôle (invisibles)'))));
  const bubble = h('button.ascii-bubble', { type: 'button', title: 'Table ASCII (autorisée à l\'examen)', 'aria-label': 'Ouvrir la table ASCII', 'aria-expanded': 'false', onclick: () => open(true, true) },
    h('span.ascii-b-ic', 'A', h('small', '65')), h('span.ascii-b-l', 'Table ASCII'));
  document.body.appendChild(panel);
  document.body.appendChild(bubble);
  els = { panel, bubble, search, out, table, mode: head.querySelector('.ascii-mode') };
  select(null);
  window.addEventListener('resize', () => place());
  open(!!settings().asciiOpen, false);
}

/* la bulle se montre partout où l'on fait des exercices (et sur les fiches) */
function shown(route) {
  if (!route) return false;
  if (route.view === 'c') return !!route.b;
  return ['examen', 'saut', 'bac-a-sable', 'oral', 'fiches'].includes(route.view);
}
let visible = false;
/* appelé à chaque changement de page */
function context(route) {
  if (!els) return;
  visible = shown(route);
  const need = needsRoute(route);
  els.bubble.classList.toggle('need', need);
  els.bubble.title = need ? 'Table ASCII : utile pour cet exercice (autorisée à l\'examen)' : 'Table ASCII (autorisée à l\'examen)';
  els.bubble.hidden = !visible || !els.panel.hidden;
}

/* le petit bouton dans l'en-tête des exercices qui en ont besoin */
function chip() {
  return h('button.ascii-chip', { type: 'button', title: 'Ouvrir la table ASCII sans quitter l\'exercice', onclick: () => open(true, true) }, h('span.ascii-chip-a', 'A=65'), 'Table ASCII');
}

UI.Ascii = { mount, context, open, needs, chip, _test: { parse, glyph, literal, needsRoute } };
})(typeof globalThis !== 'undefined' ? globalThis : this);
